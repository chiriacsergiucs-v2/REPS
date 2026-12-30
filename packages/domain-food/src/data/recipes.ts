// Recipes adapter (Task 144, PT-205; PF-004, F-099; contract C-FO-65; Task 181, F-115: the per-portion view): save a recipe (create, or replace whole with
// `recipeId` and `baseRevision`) through `runCommand` (C-PL-01) and read the owner's recipes with their lines under
// row-level security. The caller holds the operation id and passes the same one on a retry, so the server answers the
// first result and writes once (ADR-010). A recipe and its lines are read in one request, so a replace between them
// never mixes two revisions. Imports only the backend door and the kernel, no other domain (EN-3).
import { query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import type { RecipeValues } from '../model/recipe.ts';
import type { EnergyUnit } from '../model/types.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_recipe';

/** The owner's three cost bands per serving (Question 104). */
import type { CostLevel } from '../model/types.ts';
export type { CostLevel };

/** The Recipe value of C-FO-65: decimals canonical, the ingredients in the order they were saved. */
export type Recipe = {
  id: Uuid;
  clientId: AccountId;
  name: string;
  /** Null on a copy of a library recipe (C-FO-101) until the owner weighs it. */
  batchWeightGrams: Decimal | null;
  ingredients: { foodId: Uuid; grams: Decimal }[];
  sourceUrl: string | null;
  cookMinutes: number | null;
  costLevel: CostLevel | null;
  instructions?: string | null;
  /** The ingredient lines the client confirmed, as typed; the nutrition comes from `ingredients`. */
  ingredientLines?: string[] | null;
  /** The text of the library recipe this one was copied from (C-FO-101); no save changes it. */
  copiedLines?: string[] | null;
  createdAt: string;
  updatedAt: string | null;
  revision: number;
};

/**
 * C-FO-65 input: a create names the zone it is dated in (ADR-043); a replace names the recipe and the revision seen.
 * A replace keeps an optional field that is left out, and `null` removes it.
 */
export type RecipeInput = RecipeValues & {
  sourceUrl?: string | null;
  cookMinutes?: number | null;
  costLevel?: CostLevel | null;
  portions?: number | null;
  instructions?: string | null;
  ingredientLines?: string[] | null;
} & (
    | { recipeId?: undefined; baseRevision?: undefined; entryZone: IanaZone }
    | { recipeId: Uuid; baseRevision: number; entryZone?: IanaZone }
  );

/** C-FO-65 errors: an ingredient refusal or a missing ingredient food also carries its 1-based `line`. */
export type RecipeError =
  | (Invalid<
      | 'name'
      | 'batchWeightGrams'
      | 'ingredients'
      | 'foodId'
      | 'grams'
      | 'energyUnit'
      | 'recipeId'
      | 'baseRevision'
      | 'entryZone'
      | 'sourceUrl'
      | 'cookMinutes'
      | 'costLevel'
      | 'instructions'
      | 'ingredientLines'
    > & { line?: number })
  | (NotFound & { line?: number })
  | StaleRevision<Recipe>
  | CommonCommandError;

/** The per-portion values of a recipe from the database view (Task 180, Question 130); absent when not derivable. */
export type RecipeNutrition = {
  portions: number | null;
  energyUnit: EnergyUnit | null;
  energy: Decimal | null;
  protein: Decimal | null;
  fat: Decimal | null;
  carbohydrate: Decimal | null;
};

export type RecipePer100g = {
  energyUnit: EnergyUnit;
  energy: Decimal;
  protein: Decimal | null;
  fat: Decimal | null;
  carbohydrate: Decimal | null;
};

/** What a row of the recipe list shows: one portion where the recipe has a portions count, else 100 g cooked. */
export type RecipeSummary = {
  recipeId: Uuid;
  energyUnit: EnergyUnit;
  energy: Decimal;
  per: 'portion' | '100g';
  /** The portions count, with `per: 'portion'` only. */
  portions?: number;
};

export interface FoodRecipes {
  /** The energy of each of the owner's recipes from the two views; a recipe with none has no row. */
  listSummaries(input: { accountId: AccountId }): Promise<Result<RecipeSummary[], ReadError>>;
  /** The owner's own recipes, oldest first (a trainer's grant reads never belong here, ADR-043). */
  listRecipes(input: { accountId: AccountId }): Promise<Result<Recipe[], ReadError>>;
  /** The `food_recipe_nutrition` row of one recipe; null when the recipe is not the owner's. */
  getNutrition(input: { accountId: AccountId; recipeId: Uuid }): Promise<Result<RecipeNutrition | null, ReadError>>;
  /** The values per 100 g cooked of one recipe (ADR-052); null when it has none or is not the owner's. */
  getPer100g(input: { accountId: AccountId; recipeId: Uuid }): Promise<Result<RecipePer100g | null, ReadError>>;
  /** The names of the owner's foods, deleted ones too: a recipe keeps naming a food that was deleted later. */
  listIngredientNames(input: { accountId: AccountId }): Promise<Result<{ id: Uuid; name: string }[], ReadError>>;
  /** C-FO-65. */
  saveRecipe(input: RecipeInput, opts: CommandOptions): Promise<Result<Recipe, CommandError<RecipeError>>>;
}

type StoredLine = { foodId: Uuid; grams: string; position?: number };
type Stored = Omit<Recipe, 'batchWeightGrams' | 'ingredients'> & {
  batchWeightGrams: string | null;
  ingredients: StoredLine[];
};

const COLUMNS =
  'id,clientId:client_id,name,batchWeightGrams:batch_weight_grams::text,sourceUrl:source_url,cookMinutes:cook_minutes,costLevel:cost_level,instructions,ingredientLines:ingredient_lines,copiedLines:copied_lines,createdAt:created_at,updatedAt:updated_at,revision,ingredients:food_recipe_ingredients(foodId:food_id,position,grams:grams::text)';

const toRecipe = (row: Stored): Recipe => ({
  ...row,
  batchWeightGrams: canonical(row.batchWeightGrams) as Decimal | null,
  ingredients: [...row.ingredients]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map(({ foodId, grams }) => ({ foodId, grams: canonical(grams) as Decimal })),
  revision: Number(row.revision),
});

export const foodRecipes: FoodRecipes = {
  async listRecipes({ accountId }) {
    const rows = await query<Stored>('food_recipes', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(toRecipe),
    );
  },
  async listSummaries({ accountId }) {
    type Row = { recipeId: Uuid; energyUnit: EnergyUnit | null; energy: string | null; portions?: number | null };
    const [portion, per100g] = await Promise.all([
      query<Row>(
        'food_recipe_nutrition',
        'recipeId:recipe_id,portions,energyUnit:energy_unit,energy:energy_per_portion::text',
        { client_id: accountId },
      ),
      query<Row>('food_recipe_per_100g', 'recipeId:recipe_id,energyUnit:energy_unit,energy:energy_per_100g::text', {
        client_id: accountId,
      }),
    ]);
    if (!portion.ok) return err(readError(portion.error));
    if (!per100g.ok) return err(readError(per100g.error));
    const found = new Map<Uuid, RecipeSummary>();
    for (const [rows, per] of [
      [per100g.value, '100g'],
      [portion.value, 'portion'],
    ] as const) {
      for (const { recipeId, energyUnit, energy, portions } of rows) {
        if (energyUnit && energy) {
          found.set(recipeId, {
            recipeId,
            energyUnit,
            energy: canonical(energy) as Decimal,
            per,
            ...(portions ? { portions: Number(portions) } : {}),
          });
        }
      }
    }
    return ok([...found.values()]);
  },
  async getNutrition({ accountId, recipeId }) {
    type Row = Omit<RecipeNutrition, 'energy' | 'protein' | 'fat' | 'carbohydrate'> & {
      energy: string | null;
      protein: string | null;
      fat: string | null;
      carbohydrate: string | null;
    };
    const rows = await query<Row>(
      'food_recipe_nutrition',
      'portions,energyUnit:energy_unit,energy:energy_per_portion::text,protein:protein_g_per_portion::text,fat:fat_g_per_portion::text,carbohydrate:carbohydrate_g_per_portion::text',
      { client_id: accountId, recipe_id: recipeId },
    );
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    if (!row) return ok(null);
    return ok({
      portions: row.portions === null ? null : Number(row.portions),
      energyUnit: row.energyUnit,
      energy: canonical(row.energy),
      protein: canonical(row.protein),
      fat: canonical(row.fat),
      carbohydrate: canonical(row.carbohydrate),
    });
  },
  async getPer100g({ accountId, recipeId }) {
    type Row = {
      energyUnit: EnergyUnit;
      energy: string;
      protein: string | null;
      fat: string | null;
      carbohydrate: string | null;
    };
    const rows = await query<Row>(
      'food_recipe_per_100g',
      'energyUnit:energy_unit,energy:energy_per_100g::text,protein:protein_per_100g::text,fat:fat_per_100g::text,carbohydrate:carbohydrate_per_100g::text',
      { client_id: accountId, recipe_id: recipeId },
    );
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    if (!row) return ok(null);
    return ok({
      energyUnit: row.energyUnit,
      energy: canonical(row.energy) as Decimal,
      protein: canonical(row.protein),
      fat: canonical(row.fat),
      carbohydrate: canonical(row.carbohydrate),
    });
  },
  async listIngredientNames({ accountId }) {
    const rows = await query<{ id: Uuid; name: string }>('food_personal_foods', 'id,name', { client_id: accountId });
    return rows.ok ? ok(rows.value) : err(readError(rows.error));
  },
  async saveRecipe(input, opts) {
    const done = await runCommand<Recipe, RecipeError>(SAVE, { p_recipe: input }, opts);
    // The command answers the lines already in their order, without a position.
    return done.ok ? ok(toRecipe(done.value as unknown as Stored)) : done;
  },
};
