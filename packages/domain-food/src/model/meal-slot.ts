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
