// Weekly plan generator (Task 317, PT-614; PF-061, F-110 Training-aware weekly meal plan). A pure function over typed
// inputs returning a draft week or a typed error; no stored or imported content (Question 69). The only scaling rule is
// the owner's (Question 820): the day's carbohydrate is the target × 1.2 (hard), 1.0 (easy) or 0.8 (rest), protein is
// the same every day over 3 or more meals, and fat balances the energy target with the factors of D-512.
//
// No rule turns a day target into a recipe serving size, so the plan names one recipe per meal and no quantity. Recipes
// are filtered by allergens and diet tags and taken in turn, in the order given, per meal type. A stored item needs a
// meal slot and a portion, so the caller gives both to `draftToPlanInput`; `saveGeneratedDraft` (data/plans.ts) sends
// the result to the plan command (C-FO-81) as a draft of source `generator`.
import { addDecimals, compareDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { MACRO_ENERGY_FACTORS } from './breakdown.ts';
import { weekStartOf } from './budget.ts';
import type { GoalEnergy } from './goals.ts';
import type { MealPlanInput, MealPlanItemInput } from './plan.ts';
import { weekdayOf, type Weekday } from './targets.ts';

export type DayType = 'hard' | 'easy' | 'rest';

/** The carbohydrate factor of each day type (Question 820). */
export const CARBOHYDRATE_FACTORS: Readonly<Record<DayType, Decimal>> = Object.freeze({
  hard: '1.2' as Decimal,
  easy: '1' as Decimal,
  rest: '0.8' as Decimal,
});

/** Protein is spread over at least this many meals (Questions 106 and 820). */
export const MIN_MEALS_PER_DAY = 3;

/** One recipe of the input, with its values per serving (Question 820). */
export type PlanRecipe = {
  id: string;
  name: string;
  mealType: string;
  energyKcal: Decimal;
  proteinG: Decimal;
  carbohydrateG: Decimal;
  fatG: Decimal;
  allergens: ReadonlyArray<string>;
  dietTags: ReadonlyArray<string>;
};

export type PlanInput = {
  /** The first day of the plan; it runs to the Sunday of that week. */
  today: CivilDate;
  targets: { energy: GoalEnergy | null; proteinG: Decimal | null; carbohydrateG: Decimal | null };
  dayTypes: Readonly<Record<Weekday, DayType>>;
  /** The meal type of each meal of a day, in order. */
  meals: ReadonlyArray<string>;
  recipes: ReadonlyArray<PlanRecipe>;
  /** A recipe with one of these allergens is left out. */
  allergens: ReadonlyArray<string>;
  /** A recipe must carry every one of these tags. */
  dietTags: ReadonlyArray<string>;
  /** Decimals of the fat grams. */
  places: number;
};

export type PlanDayTarget = { energyKcal: Decimal; proteinG: Decimal; carbohydrateG: Decimal; fatG: Decimal };
export type PlanDay = { date: CivilDate; dayType: DayType; target: PlanDayTarget; meals: PlanRecipe[] };
export type DraftPlan = { status: 'draft'; days: PlanDay[] };

export type PlanError =
  | { kind: 'missing_target'; field: 'energy' | 'proteinG' | 'carbohydrateG' }
  /** The factors are per kcal and nothing is converted (D-302). */
  | { kind: 'unit_not_supported' }
  /** Protein and carbohydrate alone exceed the energy target on a day of this type: no fat value balances it. */
  | { kind: 'target_conflict'; dayType: DayType }
  | Invalid<'meals'>
  | { kind: 'no_recipes' }
  | { kind: 'no_recipe_for_meal'; mealType: string };

export function generatePlan(input: PlanInput): Result<DraftPlan, PlanError> {
  const { energy, proteinG, carbohydrateG } = input.targets;
  if (energy === null) return err({ kind: 'missing_target', field: 'energy' });
  if (proteinG === null) return err({ kind: 'missing_target', field: 'proteinG' });
  if (carbohydrateG === null) return err({ kind: 'missing_target', field: 'carbohydrateG' });
  if (energy.unit !== 'kcal') return err({ kind: 'unit_not_supported' });
  if (input.meals.length < MIN_MEALS_PER_DAY) return err({ kind: 'invalid', field: 'meals', code: 'too_few' });
  if (input.recipes.length === 0) return err({ kind: 'no_recipes' });

  const eligible = input.recipes.filter(
    (recipe) =>
      !recipe.allergens.some((a) => input.allergens.includes(a)) &&
      input.dietTags.every((tag) => recipe.dietTags.includes(tag)),
  );
  const pools: { mealType: string; first: PlanRecipe; recipes: PlanRecipe[] }[] = [];
  for (const mealType of input.meals) {
    const recipes = eligible.filter((recipe) => recipe.mealType === mealType);
    const [first] = recipes;
    if (first === undefined) return err({ kind: 'no_recipe_for_meal', mealType });
    pools.push({ mealType, first, recipes });
  }

  const used = new Map<string, number>();
  const days: PlanDay[] = [];
  const end = addDays(weekStartOf(input.today), 6);
  for (let date = input.today; date <= end; date = addDays(date, 1)) {
    const dayType = input.dayTypes[weekdayOf(date)];
    const carbohydrate = multiplyDecimals(carbohydrateG, CARBOHYDRATE_FACTORS[dayType]);
    const otherEnergy = addDecimals(
      multiplyDecimals(proteinG, MACRO_ENERGY_FACTORS.protein),
      multiplyDecimals(carbohydrate, MACRO_ENERGY_FACTORS.carbohydrate),
    );
    if (compareDecimals(otherEnergy, energy.value) > 0) return err({ kind: 'target_conflict', dayType });
    const fatEnergy = addDecimals(energy.value, multiplyDecimals(otherEnergy, '-1' as Decimal));
    const meals = pools.map(({ mealType, first, recipes }) => {
      const turn = used.get(mealType) ?? 0;
      used.set(mealType, turn + 1);
      return recipes[turn % recipes.length] ?? first;
    });
    days.push({
      date,
      dayType,
      target: {
        energyKcal: energy.value,
        proteinG,
        carbohydrateG: carbohydrate,
        fatG: divideRounded(fatEnergy, MACRO_ENERGY_FACTORS.fat, input.places),
      },
      meals,
    });
  }
  return ok({ status: 'draft', days });
}

/** What a stored plan needs and the generator does not decide. No rule gives a portion, so none has a default. */
export type DraftChoices = {
  /** The meal slot of each meal of a day, in the order of `PlanInput.meals`. */
  mealSlotIds: ReadonlyArray<Uuid>;
  /** The portion of each recipe by id: grams of cooked food. */
  portions: Readonly<Record<string, Decimal>>;
};

export type DraftSaveError =
  | { kind: 'empty_draft' }
  | { kind: 'missing_slot'; meal: number }
  | { kind: 'missing_portion'; recipeId: string };

/** The draft as a create of the plan command: the week of its first day, one item per meal of each of its days. */
export function draftToPlanInput(draft: DraftPlan, choices: DraftChoices): Result<MealPlanInput, DraftSaveError> {
  const [start] = draft.days;
  if (start === undefined) return err({ kind: 'empty_draft' });
  const items: MealPlanItemInput[] = [];
  for (const day of draft.days) {
    for (const [meal, recipe] of day.meals.entries()) {
      const mealSlotId = choices.mealSlotIds[meal];
      if (mealSlotId === undefined) return err({ kind: 'missing_slot', meal });
      const portion = choices.portions[recipe.id];
      if (portion === undefined) return err({ kind: 'missing_portion', recipeId: recipe.id });
      items.push({ weekday: weekdayOf(day.date), mealSlotId, recipeId: recipe.id as Uuid, portion });
    }
  }
  return ok({ weekStart: weekStartOf(start.date), source: 'generator', items });
}
