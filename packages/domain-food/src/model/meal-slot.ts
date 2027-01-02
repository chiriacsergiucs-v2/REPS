// Meal slot model (Task 203, PT-401; ADR-036): the owner's slots as a typed value, the check of a chosen slot against
// that list and the revision input that moves a saved entry. The slot names live in the database, never here; the
// database repeats the check (ADR-009, ADR-012).
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { PER_BASIS_FIELDS } from './nutrients.ts';
import type { FoodEntry, FoodEntryRevision, PortionMeasure } from './types.ts';

export type MealSlot = { id: Uuid; label: string; position: number; revision: number };
/** The owner's slots in meal order. */
export type MealSlotList = ReadonlyArray<MealSlot>;

/** The most slots `food_save_meal_slots` takes, and the longest label. */
export const MAX_MEAL_SLOTS = 50;
const LABEL_MAX = 40;

/** One meal of the form that edits the set; a meal without `id` is new. `key` stays with the row when it moves. */
export type MealRow = { key: string; id?: Uuid; label: string };
/** The form's rows and the set they were read from, so a later read never lets a save overwrite a newer set. */
export type MealDraft = { rows: MealRow[]; saved: MealSlotList };

export const mealDraft = (slots: MealSlotList): MealDraft => ({
  rows: slots.map(({ id, label }) => ({ key: id, id, label })),
  saved: slots,
});

export const mealSlotsInput = ({ rows, saved }: MealDraft) => ({
  slots: rows.map(({ id, label }) => ({ ...(id ? { id } : {}), label })),
  baseRevision: saved[0]?.revision ?? 0,
});

/** The saved meals the form leaves out: saving deletes them. */
export const removedMeals = ({ rows, saved }: MealDraft): MealSlot[] =>
  saved.filter((slot) => !rows.some((row) => row.id === slot.id));

/** The first name the database would refuse. */
export function mealRowProblem(rows: readonly MealRow[]): { index: number; code: 'required' | 'too_long' } | null {
  for (const [index, { label }] of rows.entries()) {
    const length = [...label.trim()].length;
    if (length === 0) return { index, code: 'required' };
    if (length > LABEL_MAX) return { index, code: 'too_long' };
  }
  return null;
}

/** A slot that is not on the list is refused, never replaced; `null` (no slot) is always valid. */
export function validateMealSlot(
  mealSlotId: Uuid | null,
  slots: MealSlotList,
): Result<Uuid | null, Invalid<'mealSlotId'>> {
  if (mealSlotId === null || slots.some((slot) => slot.id === mealSlotId)) return ok(mealSlotId);
  return err({ kind: 'invalid', field: 'mealSlotId', code: 'unknown' });
}

/** The revision input that changes only the slot of a saved entry: every stored input goes back exactly as it is. */
export function slotRevision(entry: FoodEntry, mealSlotId: Uuid | null): FoodEntryRevision {
  const common = {
    ...(entry.foodName === null ? {} : { foodName: entry.foodName }),
    labelEnergyValue: entry.labelEnergyValue,
    energyUnit: entry.energyUnit,
    journalDate: entry.journalDate,
    entryZone: entry.entryZone,
    mealSlotId,
  };
  if (entry.basis === 'whole_portion') {
    return { ...common, route: 'energy_only', basis: 'whole_portion', wholePortionConfirmed: true };
  }
  const values = Object.fromEntries(
    PER_BASIS_FIELDS.flatMap((field) => (entry[field] === null ? [] : [[field, entry[field]]])),
  );
  const preparationState = entry.preparationState ?? 'not_stated';
  return {
    ...common,
    ...values,
    route: entry.route === 'copy' ? 'copy' : 'manual',
    basis: entry.basis,
    preparationState,
    portionPreparationState: preparationState,
    // A label entry always stores its portion and measure (BR-001, BR-004).
    portionQuantity: entry.portionQuantity as Decimal,
    portionMeasure: entry.portionMeasure as PortionMeasure,
  };
}
