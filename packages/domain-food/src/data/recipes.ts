// Recipes adapter (Task 144, PT-205; PF-004, F-099; contract C-FO-65): save a recipe (create, or replace whole with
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
  batchWeightGrams: Decimal;
  ingredients: { foodId: Uuid; grams: Decimal }[];
  sourceUrl: string | null;
  cookMinutes: number | null;
  costLevel: CostLevel | null;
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
    > & { line?: number })
  | (NotFound & { line?: number })
  | StaleRevision<Recipe>
  | CommonCommandError;

export interface FoodRecipes {
  /** The owner's own recipes, oldest first (a trainer's grant reads never belong here, ADR-043). */
  listRecipes(input: { accountId: AccountId }): Promise<Result<Recipe[], ReadError>>;
  /** C-FO-65. */
  saveRecipe(input: RecipeInput, opts: CommandOptions): Promise<Result<Recipe, CommandError<RecipeError>>>;
}

type StoredLine = { foodId: Uuid; grams: string; position?: number };
type Stored = Omit<Recipe, 'batchWeightGrams' | 'ingredients'> & {
  batchWeightGrams: string;
  ingredients: StoredLine[];
};

const COLUMNS =
  'id,clientId:client_id,name,batchWeightGrams:batch_weight_grams::text,sourceUrl:source_url,cookMinutes:cook_minutes,costLevel:cost_level,createdAt:created_at,updatedAt:updated_at,revision,ingredients:food_recipe_ingredients(foodId:food_id,position,grams:grams::text)';

const toRecipe = (row: Stored): Recipe => ({
  ...row,
  batchWeightGrams: canonical(row.batchWeightGrams) as Decimal,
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
  async saveRecipe(input, opts) {
    const done = await runCommand<Recipe, RecipeError>(SAVE, { p_recipe: input }, opts);
    // The command answers the lines already in their order, without a position.
    return done.ok ? ok(toRecipe(done.value as unknown as Stored)) : done;
  },
};
