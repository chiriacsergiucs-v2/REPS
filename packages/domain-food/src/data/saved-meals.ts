// Saved meal adapter (Task 148, PT-209; PF-005): save (C-FO-38) and log (C-FO-39), one command each through
// `runCommand` (C-PL-01). The caller holds the operation id and passes the same one on a retry, so the server answers
// the first result and writes once (ADR-010); this file never makes a new id. Kept apart from `FoodData` so the day
// screens and their fakes are unchanged. Imports only the backend door and the kernel, no other domain (EN-3).
import { query, runCommand, type CommandError, type Truncated, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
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

/** The server sends a nutrient that was not entered as null; the model leaves it out, never 0 (BR-008). */
const NUTRIENTS = [
  'proteinPerBasis',
  'fatPerBasis',
  'carbohydratePerBasis',
  'fibrePerBasis',
  'sugarsPerBasis',
  'saltPerBasis',
  'saturatedFatPerBasis',
  'cholesterolPerBasis',
  'sodiumPerBasis',
] as const;

type LineRow = Omit<SavedMealLine, (typeof NUTRIENTS)[number] | 'foodName'> & {
  foodName: string | null;
} & Partial<Record<(typeof NUTRIENTS)[number], string | null>>;

/** A line as `private.saved_meal_json` returns it: decimals as text, canonical form applied here. */
export function toSavedMealLine(row: LineRow): SavedMealLine {
  const nutrients = Object.fromEntries(
    NUTRIENTS.flatMap((key) => {
      const value = canonical(row[key] ?? null);
      return value === null ? [] : [[key, value]];
    }),
  );
  const { foodName, ...rest } = row;
  const base = Object.fromEntries(
    Object.entries(rest).filter(([key]) => !(NUTRIENTS as readonly string[]).includes(key)),
  );
  return {
    ...base,
    ...(foodName === null ? {} : { foodName }),
    ...nutrients,
    labelEnergyValue: canonical(row.labelEnergyValue) as Decimal,
    portionQuantity: canonical(row.portionQuantity) as Decimal,
    energyValue: canonical(row.energyValue) as Decimal,
  } as SavedMealLine;
}

export function toSavedMeal(meal: SavedMeal): SavedMeal {
  return { ...meal, lines: (meal.lines as unknown as LineRow[]).map(toSavedMealLine) };
}

const MEAL_COLUMNS = 'id,clientId:client_id,name,revision,createdAt:created_at';
const LINE_COLUMNS =
  'mealId:meal_id,position,foodName:food_name,labelEnergyValue:label_energy_value::text,energyUnit:energy_unit,basis,preparationState:preparation_state,portionQuantity:portion_quantity::text,portionMeasure:portion_measure,energyValue:energy_value::text,proteinPerBasis:protein_per_basis::text,fatPerBasis:fat_per_basis::text,carbohydratePerBasis:carbohydrate_per_basis::text,fibrePerBasis:fibre_per_basis::text,sugarsPerBasis:sugars_per_basis::text,saltPerBasis:salt_per_basis::text,saturatedFatPerBasis:saturated_fat_per_basis::text,cholesterolPerBasis:cholesterol_per_basis::text,sodiumPerBasis:sodium_per_basis::text';

type MealRow = { id: Uuid; clientId: AccountId; name: string; revision: number; createdAt: string };
type StoredLineRow = LineRow & { mealId: Uuid; position: number };

const readError = (e: ReadError | Truncated | { kind: 'sql_error'; sqlstate: string }): ReadError =>
  e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e.kind === 'truncated' ? { kind: 'unconfirmed' } : e;

export const foodSavedMeals: FoodSavedMeals = {
  async listSavedMeals({ accountId }) {
    const [meals, lines] = await Promise.all([
      query<MealRow>('food_saved_meals', MEAL_COLUMNS, { client_id: accountId }),
      query<StoredLineRow>('food_saved_meal_lines', LINE_COLUMNS, { client_id: accountId }),
    ]);
    if (!meals.ok) return err(readError(meals.error));
    if (!lines.ok) return err(readError(lines.error));
    return ok(
      meals.value
        .filter((m) => m.clientId === accountId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((m) => ({
          id: m.id,
          clientId: m.clientId,
          name: m.name,
          revision: Number(m.revision),
          lines: lines.value
            .filter((l) => l.mealId === m.id)
            .sort((a, b) => a.position - b.position)
            .map((stored) => {
              const row: LineRow & Partial<Pick<StoredLineRow, 'mealId' | 'position'>> = { ...stored };
              delete row.mealId;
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
