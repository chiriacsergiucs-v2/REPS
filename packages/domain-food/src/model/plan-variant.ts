// Three-meal plan variant (Task 435, PT-824; F-046; Question 108). The owner's rule is the meal count, three, and the
// default times 08:00, 13:00 and 19:00 that the athlete can change. No content or medical rule is added. Pure: with the
// variant off the generator input is returned unchanged.
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { PlanInput } from './plan-generator.ts';

/** The stored values of `food_plan_settings.plan_variant`. */
export type PlanVariant = 'default' | 'three_meals';

/** A wall-clock time of day, `HH:MM`. */
export type MealTimes = readonly [string, string, string];

export const THREE_MEAL_TIMES: MealTimes = Object.freeze(['08:00', '13:00', '19:00'] as const);

export type PlanVariantError =
  /** The variant is on and the caller named no three meals. */
  { kind: 'missing_meals' } | Invalid<'mealTimes' | 'planned'>;

export type VariantPlanInput = {
  input: PlanInput;
  /** The time of each meal of `input.meals`; null with the variant off. */
  mealTimes: MealTimes | null;
};

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;

/**
 * The generator input for a variant. With `three_meals` the plan has the three meal types given, in order, at strictly
 * increasing times. A planned meal beyond the third is refused, never dropped.
 */
export function applyPlanVariant(
  input: PlanInput,
  variant: PlanVariant,
  choices: { meals?: ReadonlyArray<string>; mealTimes?: MealTimes } = {},
): Result<VariantPlanInput, PlanVariantError> {
  if (variant === 'default') return ok({ input, mealTimes: null });
  const { meals, mealTimes = THREE_MEAL_TIMES } = choices;
  if (meals === undefined || meals.length !== 3) return err({ kind: 'missing_meals' });
  const [first, second, third] = mealTimes;
  if (!mealTimes.every((time) => TIME.test(time)) || !(first < second && second < third))
    return err({ kind: 'invalid', field: 'mealTimes', code: 'invalid' });
  if (input.planned?.some((pair) => pair.meal >= 3)) return err({ kind: 'invalid', field: 'planned', code: 'invalid' });
  return ok({ input: { ...input, meals }, mealTimes });
}
