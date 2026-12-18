// Saved meal (Task 148, PT-209; PF-005 saved meals; contracts.md §2.4 SavedMeal, C-FO-38, C-FO-39, C-FO-44). A meal is a
// named list of lines; each line holds the label values and the portion of a food entry. The total of a meal keeps one
// figure per energy unit: kcal and kJ lines are never converted or added together (BR-003), each total is the exact
// unrounded sum of its lines' energy (BR-006, D-408) and the screen rounds once. Out: no screen, no change to the day
// total rules. Pure: imports only the kernel (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { addDecimals } from './energy.ts';
import type { EnergyUnit, FoodEntry, FoodField, LabelEntryInput } from './types.ts';

/** A line holds the label values and the portion as an entry does (the date, zone and route belong to the log). */
export type SavedMealLine = Omit<
  LabelEntryInput,
  'route' | 'journalDate' | 'entryZone' | 'elapsedMs' | 'copiedFrom'
> & {
  /** The stored unrounded energy of the portion (BR-006). */
  energyValue: Decimal;
};
/** A line as it is sent to save: the server computes the energy of the portion. */
export type SavedMealLineInput = Omit<SavedMealLine, 'energyValue'>;
export type SavedMeal = { id: Uuid; clientId: AccountId; name: string; lines: SavedMealLine[]; revision: number };

/** C-FO-38 input: without `mealId` a meal is created; with it the caller's meal is replaced whole and `baseRevision` is required. */
export type SavedMealInput = {
  mealId?: Uuid;
  baseRevision?: number;
  name: string;
  lines: SavedMealLineInput[];
};

/** The one place a bad line is named: the 1-based position of the line the server refused (QG-15). */
export type SavedMealInvalid = Invalid<FoodField | 'name' | 'lines' | 'baseRevision' | 'journalDate' | 'entryZone'> & {
  line?: number;
};
/** C-FO-38 and C-FO-39 errors: a missing meal is `not_found`, a failed save is a typed value, nothing is clamped. */
export type SavedMealError = SavedMealInvalid | NotFound | StaleRevision<SavedMeal> | CommonCommandError;

export type SavedMealTotal = { unit: EnergyUnit; totalUnrounded: Decimal; lineCount: number };

const UNIT_ORDER: Record<EnergyUnit, number> = { kcal: 0, kJ: 1 };

/** One total per unit that the meal has lines in, kcal first; `[]` for a meal with no lines. Never converts kcal to kJ. */
export function savedMealTotals(
  lines: ReadonlyArray<Pick<SavedMealLine, 'energyUnit' | 'energyValue'>>,
): SavedMealTotal[] {
  const byUnit = new Map<EnergyUnit, SavedMealTotal>();
  for (const line of lines) {
    const current = byUnit.get(line.energyUnit);
    byUnit.set(
      line.energyUnit,
      current
        ? {
            unit: line.energyUnit,
            totalUnrounded: addDecimals(current.totalUnrounded, line.energyValue),
            lineCount: current.lineCount + 1,
          }
        : { unit: line.energyUnit, totalUnrounded: line.energyValue, lineCount: 1 },
    );
  }
  return [...byUnit.values()].sort((a, b) => UNIT_ORDER[a.unit] - UNIT_ORDER[b.unit]);
}

/**
 * The line a saved meal keeps from a logged entry (Task 149): the label values and the portion exactly as stored, a
 * value that was not entered left out, never 0 (BR-008). An energy-only entry has no label basis and no portion, so it
 * has no line (null; the server refuses it too, BR-002). Nothing is converted or rounded.
 */
export function savedMealLineFromEntry(entry: FoodEntry): SavedMealLineInput | null {
  if (entry.route === 'energy_only' || entry.basis === 'whole_portion') return null;
  if (entry.portionQuantity === null || entry.portionMeasure === null) return null;
  const preparationState = entry.preparationState ?? 'not_stated';
  const optional = Object.fromEntries(
    (
      [
        ['proteinPerBasis', entry.proteinPerBasis],
        ['fatPerBasis', entry.fatPerBasis],
        ['carbohydratePerBasis', entry.carbohydratePerBasis],
        ['fibrePerBasis', entry.fibrePerBasis],
        ['sugarsPerBasis', entry.sugarsPerBasis],
        ['saltPerBasis', entry.saltPerBasis],
        ['saturatedFatPerBasis', entry.saturatedFatPerBasis],
        ['cholesterolPerBasis', entry.cholesterolPerBasis],
        ['sodiumPerBasis', entry.sodiumPerBasis],
      ] as const
    ).filter(([, value]) => value !== null),
  );
  return {
    ...(entry.foodName === null ? {} : { foodName: entry.foodName }),
    labelEnergyValue: entry.labelEnergyValue,
    energyUnit: entry.energyUnit,
    basis: entry.basis,
    preparationState,
    portionPreparationState: preparationState,
    portionQuantity: entry.portionQuantity,
    portionMeasure: entry.portionMeasure,
    ...optional,
  };
}
