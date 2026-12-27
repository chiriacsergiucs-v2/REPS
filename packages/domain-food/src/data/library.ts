// Recipe library adapter (Task 283; F-128 In-app recipe library): the shared read-only recipes (Task 281, C-FO-62) with
// the cook time and cost filters (F-116, Task 325), one recipe by id under row-level security, and the copy into the
// caller's own recipes (C-FO-101) through `runCommand`; the caller holds the operation id and passes the same one on a
// retry. Imports only the backend door and the kernel, no other domain (EN-3).
import { callFunction, query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { IanaZone } from '@reps/shared/time';
import type { CostLevel, EnergyUnit } from '../model/types.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const COPY: CommandName = 'food_copy_library_recipe';

export type LibraryRecipe = {
  id: Uuid;
  title: string;
  portions: number;
  energyPerPortion: Decimal;
  energyUnit: EnergyUnit;
  cookMinutes: number | null;
  costLevel: CostLevel | null;
  steps: string[];
  ingredients: { foodName: string; quantity: Decimal; measure: string }[];
};

/** A filter left out changes nothing; a recipe without the value does not match that filter. */
export type LibraryFilters = { maxCookMinutes?: number; maxCostLevel?: CostLevel };

export type CopyLibraryError =
  Invalid<'libraryRecipeId' | 'entryZone' | 'name' | 'ingredientLines' | 'steps'> | NotFound | CommonCommandError;

export interface FoodLibrary {
  /** At most 50 recipes whose title matches, by title. */
  search(input: { query: string } & LibraryFilters): Promise<Result<LibraryRecipe[], ReadError>>;
  /** One library recipe; null when there is none. */
  getRecipe(input: { id: Uuid }): Promise<Result<LibraryRecipe | null, ReadError>>;
  /** C-FO-101: the answer is the id of the new own recipe. */
  copyRecipe(
    input: { libraryRecipeId: Uuid; entryZone: IanaZone },
    opts: CommandOptions,
  ): Promise<Result<{ id: Uuid }, CommandError<CopyLibraryError>>>;
}

type Stored = Omit<LibraryRecipe, 'portions' | 'energyPerPortion' | 'ingredients' | 'steps'> & {
  portions: number | string;
  energyPerPortion: string;
  steps: string[] | null;
  ingredients: { foodName: string; quantity: string; measure: string }[] | null;
};

const toRecipe = (row: Stored): LibraryRecipe => ({
  ...row,
  portions: Number(row.portions),
  energyPerPortion: canonical(row.energyPerPortion) as Decimal,
  cookMinutes: row.cookMinutes ?? null,
  costLevel: row.costLevel ?? null,
  steps: row.steps ?? [],
  ingredients: (row.ingredients ?? []).map((line) => ({
    foodName: line.foodName,
    quantity: canonical(line.quantity) as Decimal,
    measure: line.measure,
  })),
});

type Row = Omit<Stored, 'steps' | 'ingredients'> & {
  steps: { position: number; text: string }[];
  ingredients: { position: number; foodName: string; quantity: string; measure: string }[];
};

const COLUMNS =
  'id,title,portions,energyPerPortion:energy_per_portion::text,energyUnit:energy_unit,cookMinutes:cook_minutes,costLevel:cost_level,steps:food_library_recipe_steps(position,text),ingredients:food_library_recipe_ingredients(position,foodName:food_name,quantity:quantity::text,measure)';

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

export const foodLibrary: FoodLibrary = {
  async search({ query: text, maxCookMinutes, maxCostLevel }) {
    const outcome = await callFunction('food_search_library', {
      p_query: text,
      ...(maxCookMinutes === undefined ? {} : { p_max_cook_minutes: maxCookMinutes }),
      ...(maxCostLevel === undefined ? {} : { p_max_cost_level: maxCostLevel }),
    });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as
      { ok: true; value: { recipes: Stored[] } } | { ok: false; error: { kind: string; field?: string } };
    if (!body.ok) {
      // A query with no letter or digit, or over the length limit, is refused as typed: it matches nothing.
      if (body.error.kind === 'invalid' && body.error.field === 'query') return ok([]);
      return err({ kind: body.error.kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed' });
    }
    return ok(body.value.recipes.map(toRecipe));
  },
  async getRecipe({ id }) {
    const rows = await query<Row>('food_library_recipes', COLUMNS, { id });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    if (!row) return ok(null);
    return ok(
      toRecipe({
        ...row,
        steps: [...row.steps].sort(byPosition).map((step) => step.text),
        ingredients: [...row.ingredients].sort(byPosition),
      }),
    );
  },
  async copyRecipe(input, opts) {
    return runCommand<{ id: Uuid }, CopyLibraryError>(COPY, { p_input: input }, opts);
  },
};
