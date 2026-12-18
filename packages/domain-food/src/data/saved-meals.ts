// Saved meal adapter (Task 148, PT-209; PF-005): save (C-FO-38) and log (C-FO-39), one command each through
// `runCommand` (C-PL-01). The caller holds the operation id and passes the same one on a retry, so the server answers
// the first result and writes once (ADR-010); this file never makes a new id. Kept apart from `FoodData` so the day
// screens and their fakes are unchanged. Imports only the backend door and the kernel, no other domain (EN-3).
import { runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import { ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import type { FoodEntry } from '../model/types.ts';
import type { SavedMeal, SavedMealError, SavedMealInput, SavedMealLine } from '../model/saved-meal.ts';
import type { Uuid } from '@reps/shared/ids';
import { canonical, toEntry, type CommandOptions, type EntryRow } from './index.ts';

const SAVE: CommandName = 'food_save_saved_meal';
const LOG: CommandName = 'food_log_saved_meal';

export interface FoodSavedMeals {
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

export const foodSavedMeals: FoodSavedMeals = {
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
