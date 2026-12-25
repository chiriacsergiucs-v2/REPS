// Saved meal adapter (Task 148, PT-209; PF-005): save (C-FO-38) and log (C-FO-39), one command each through
// `runCommand` (C-PL-01). The caller holds the operation id and passes the same one on a retry, so the server answers
// the first result and writes once (ADR-010); this file never makes a new id. Kept apart from `FoodData` so the day
// screens and their fakes are unchanged. Imports only the backend door and the kernel, no other domain (EN-3).
import { query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { PER_BASIS_COLUMNS, PER_BASIS_FIELDS } from '../model/nutrients.ts';
import type { FoodEntry } from '../model/types.ts';
import type { SavedMeal, SavedMealError, SavedMealInput, SavedMealLine } from '../model/saved-meal.ts';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { canonical, toEntry, type CommandOptions, type EntryRow, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_saved_meal';
const LOG: CommandName = 'food_log_saved_meal';

export interface FoodSavedMeals {
  /** C-FO-50: the owner's saved meals with their lines, oldest first (row-level security decides, ADR-009). */
  listSavedMeals(input: { accountId: AccountId }): Promise<Result<SavedMeal[], ReadError>>;
  /** C-FO-38. Create without `mealId`; replace whole with `mealId` and `baseRevision`. */
  saveSavedMeal(input: SavedMealInput, opts: CommandOptions): Promise<Result<SavedMeal, CommandError<SavedMealError>>>;
  /** C-FO-39: one `copy` entry per line, in line order, the stored values copied. Another account's meal is `not_found`. */
  logSavedMeal(
    input: { mealId: Uuid; journalDate: CivilDate; entryZone: IanaZone },
    opts: CommandOptions,
  ): Promise<Result<{ entries: FoodEntry[] }, CommandError<SavedMealError>>>;
}

/** The server sends a per-basis value that was not entered as null; the model leaves it out, never 0 (BR-008). */
type LineRow = Omit<SavedMealLine, (typeof PER_BASIS_FIELDS)[number] | 'foodName'> & {
  foodName: string | null;
} & Partial<Record<(typeof PER_BASIS_FIELDS)[number], string | null>>;

/** A line as `private.saved_meal_json` returns it: decimals as text, canonical form applied here. */
export function toSavedMealLine(row: LineRow): SavedMealLine {
  const nutrients = Object.fromEntries(
    PER_BASIS_FIELDS.flatMap((key) => {
      const value = canonical(row[key] ?? null);
      return value === null ? [] : [[key, value]];
    }),
  );
  const { foodName, catalogProductId, personalFoodId, recipeId, ...rest } = row;
  const base = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !(PER_BASIS_FIELDS as readonly string[]).includes(key)),
  );
  return {
    ...base,
    ...(foodName === null ? {} : { foodName }),
    ...(catalogProductId ? { catalogProductId } : {}),
    ...(personalFoodId ? { personalFoodId } : {}),
    ...(recipeId ? { recipeId } : {}),
    ...nutrients,
    labelEnergyValue: canonical(row.labelEnergyValue) as Decimal,
    portionQuantity: canonical(row.portionQuantity) as Decimal,
    energyValue: canonical(row.energyValue) as Decimal,
  } as SavedMealLine;
}

export function toSavedMeal(meal: SavedMeal): SavedMeal {
  return { ...meal, lines: (meal.lines as unknown as LineRow[]).map(toSavedMealLine) };
}

const LINE_COLUMNS = [
  'position',
  'foodName:food_name',
  'labelEnergyValue:label_energy_value::text',
  'energyUnit:energy_unit',
  'basis',
  'preparationState:preparation_state',
  'portionQuantity:portion_quantity::text',
  'portionMeasure:portion_measure',
  'energyValue:energy_value::text',
  'catalogProductId:catalog_product_id',
  'personalFoodId:personal_food_id',
  'recipeId:recipe_id',
  ...PER_BASIS_COLUMNS,
].join(',');
// The lines come embedded in their meal, as the recipes do: one read per meal list, so the lines of all meals never add up
// to the server's row cap, and a replace between two reads cannot mix revisions.
const MEAL_COLUMNS = `id,clientId:client_id,name,revision,createdAt:created_at,lines:food_saved_meal_lines(${LINE_COLUMNS})`;

type MealRow = {
  id: Uuid;
  clientId: AccountId;
  name: string;
  revision: number;
  createdAt: string;
  lines: StoredLineRow[];
};
type StoredLineRow = LineRow & { position: number };

export const foodSavedMeals: FoodSavedMeals = {
  async listSavedMeals({ accountId }) {
    const meals = await query<MealRow>('food_saved_meals', MEAL_COLUMNS, { client_id: accountId });
    if (!meals.ok) return err(readError(meals.error));
    return ok(
      meals.value
        .filter((m) => m.clientId === accountId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((m) => ({
          id: m.id,
          clientId: m.clientId,
          name: m.name,
          revision: Number(m.revision),
          lines: [...m.lines]
            .sort((a, b) => a.position - b.position)
            .map((stored) => {
              const row: LineRow & Partial<Pick<StoredLineRow, 'position'>> = { ...stored };
              delete row.position;
              return toSavedMealLine(row);
            }),
        })),
    );
  },
  async saveSavedMeal(input, opts) {
    const done = await runCommand<SavedMeal, SavedMealError>(SAVE, { p_meal: input }, opts);
    return done.ok ? ok(toSavedMeal(done.value)) : done;
  },
  async logSavedMeal({ mealId, journalDate, entryZone }, opts) {
    const done = await runCommand<{ entries: EntryRow[] }, SavedMealError>(
      LOG,
      { p_meal_id: mealId, p_journal_date: journalDate, p_entry_zone: entryZone },
      opts,
    );
    return done.ok ? ok({ entries: done.value.entries.map(toEntry) }) : done;
  },
};
