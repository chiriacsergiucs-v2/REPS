// The line of one meal against its target on a date (F-106 Meal-level calorie and macro targets), once for the web and the
// Expo app (ADR-041).
import {
  formatEnergy,
  mealTargetProgress,
  resolveMealTarget,
  type FoodEntry,
  type MealSlot,
  type MealTarget,
} from '@reps/domain-food';
import { tMealTargets } from '@reps/i18n/w6food';
import type { CivilDate } from '@reps/shared/time';

/** The slot's line on a date: the total against the target, the target alone without a kcal entry, else no target. */
export function mealTargetText(input: {
  targets: ReadonlyArray<MealTarget>;
  slot: MealSlot;
  date: CivilDate;
  entries: ReadonlyArray<FoodEntry>;
}): string {
  const { targets, slot, date, entries } = input;
  const target = resolveMealTarget({ targets, mealSlotId: slot.id, date });
  if (!target) return tMealTargets('food.mealTargets.none', { meal: slot.label });
  const progress = mealTargetProgress({ targets, mealSlotId: slot.id, date, entries });
  const values = { meal: slot.label, target: formatEnergy(target.energyKcal) };
  const total = progress?.total ?? null;
  const line =
    total === null
      ? tMealTargets('food.mealTargets.target', values)
      : tMealTargets('food.mealTargets.progress', { ...values, logged: formatEnergy(total) });
  return progress?.hasKj ? `${line} · ${tMealTargets('food.mealTargets.kj')}` : line;
}
