// Meal targets (Task 209, PT-407; F-106 Meal-level calorie and macro targets; C-FO-69 to C-FO-71). A target belongs to one
// of the owner's meal slots from a start date. The slot total is added up on the device from the day's entries of that
// slot; nothing is converted between kcal and kJ (D-302, D-610) and no split of the daily goal is computed.
import { addDecimals, type Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { validateGoalInput } from './goals.ts';
import type { FoodEntry } from './types.ts';

export type MealTarget = {
  id: Uuid;
  clientId: AccountId;
  mealSlotId: Uuid;
  energyKcal: Decimal;
  proteinG: Decimal | null;
  fatG: Decimal | null;
  carbohydrateG: Decimal | null;
  effectiveFrom: CivilDate;
  revision: number;
};
export type MealTargetInput = {
  mealSlotId: Uuid;
  energyKcal: Decimal;
  proteinG?: Decimal;
  fatG?: Decimal;
  carbohydrateG?: Decimal;
  effectiveFrom: CivilDate;
};
export type MealTargetField = 'mealSlotId' | 'energyKcal' | 'proteinG' | 'fatG' | 'carbohydrateG' | 'effectiveFrom';
export type MealTargetError = Invalid<MealTargetField> | CommonCommandError;

/** The meal target form as typed (Task 210); the energy is kcal. */
export type MealTargetDraft = {
  mealSlotId: Uuid | null;
  energy: string;
  proteinG: string;
  fatG: string;
  carbohydrateG: string;
  effectiveFrom: string;
};

/** A chosen slot, and the amounts and start date as the day goal's (`validateGoalInput`) in kcal (QG-15). */
export function validateMealTargetInput(draft: MealTargetDraft): Result<MealTargetInput, null> {
  const checked = validateGoalInput({ ...draft, unit: 'kcal' });
  if (!checked.ok || draft.mealSlotId === null) return err(null);
  const { energy, ...rest } = checked.value;
  return ok({ ...rest, mealSlotId: draft.mealSlotId, energyKcal: energy.value });
}

/**
 * The slot's target on a date: the latest start not after it, and on the same start the one saved last. `targets` is in
 * saved order, newest first, within one start date (as `getMealTargets` answers).
 */
export function resolveMealTarget(input: {
  targets: ReadonlyArray<MealTarget>;
  mealSlotId: Uuid;
  date: CivilDate;
}): MealTarget | null {
  let found: MealTarget | null = null;
  for (const target of input.targets) {
    if (target.mealSlotId !== input.mealSlotId || target.effectiveFrom > input.date) continue;
    if (found === null || target.effectiveFrom > found.effectiveFrom) found = target;
  }
  return found;
}

/**
 * The slot's kcal total on one journal date against its target (BR-010). Null when the slot has no target on that date or
 * no live entry of that date. A kJ entry is left out, never converted (as `goalProgress`), and `hasKj` says so; `total` is
 * null when the slot has only kJ entries.
 */
export function mealTargetProgress(input: {
  targets: ReadonlyArray<MealTarget>;
  mealSlotId: Uuid;
  date: CivilDate;
  entries: ReadonlyArray<FoodEntry>;
}): { unit: 'kcal'; total: Decimal | null; target: Decimal; hasKj: boolean } | null {
  const target = resolveMealTarget(input);
  if (target === null) return null;
  const live = input.entries.filter(
    (entry) => entry.mealSlotId === input.mealSlotId && entry.journalDate === input.date && entry.deletedAt === null,
  );
  if (live.length === 0) return null;
  const counted = live.filter((entry) => entry.energyUnit === 'kcal');
  const total =
    counted.length === 0 ? null : counted.reduce((sum, entry) => addDecimals(sum, entry.energyValue), '0' as Decimal);
  return { unit: 'kcal', total, target: target.energyKcal, hasKj: counted.length < live.length };
}
