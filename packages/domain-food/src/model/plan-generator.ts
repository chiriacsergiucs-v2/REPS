// Weekly plan generator (Task 317, PT-614; PF-061, F-110 Training-aware weekly meal plan). A pure function over typed
// inputs returning a draft week or a typed error; no stored or imported content (Question 69). The only scaling rule is
// the owner's (Question 820): the day's carbohydrate is the target × 1.2 (hard), 1.0 (easy) or 0.8 (rest), protein is
// the same every day over 3 or more meals, and fat balances the energy target with the factors of D-512.
//
// The serving size is the owner's too (Question 888): each recipe is scaled to its meal's equal share of the day's kcal,
// in steps of 0.25 serving, limited to 0.5..2 servings, and no other rule. Protein is therefore not exactly the same
// every day. A recipe without the values of one serving is not scaled; the caller gives its portion. Recipes are
// filtered by allergens and diet tags and taken in turn, in the order given, per meal type. A stored item needs a meal
// slot and a portion, so the caller gives the slot to `draftToPlanInput`; `saveGeneratedDraft` (data/plans.ts) sends
// the result to the plan command (C-FO-81) as a draft of source `generator`.
import { addDecimals, compareDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { MACRO_ENERGY_FACTORS } from './breakdown.ts';
import { weekStartOf } from './budget.ts';
import type { FoodGoal, GoalEnergy } from './goals.ts';
import type { MealPlanInput, MealPlanItemInput, PlannedSlot } from './plan.ts';
import { weekdayOf, type Weekday } from './targets.ts';

export type DayType = 'hard' | 'easy' | 'rest';

/** The carbohydrate factor of each day type (Question 820). */
const CARBOHYDRATE_FACTORS: Readonly<Record<DayType, Decimal>> = Object.freeze({
  hard: '1.2' as Decimal,
  easy: '1' as Decimal,
  rest: '0.8' as Decimal,
});

/** Protein is spread over at least this many meals (Questions 106 and 820). */
const MIN_MEALS_PER_DAY = 3;

/** One recipe of the input, with its values per serving (Question 820). */
export type PlanRecipe = {
  id: string;
  name: string;
  mealType: string;
  /** Per serving. A stored recipe may lack them: left out, never zero. Only `energyKcal` is read (Question 888). */
  energyKcal?: Decimal;
  proteinG?: Decimal;
  carbohydrateG?: Decimal;
  fatG?: Decimal;
  allergens: ReadonlyArray<string>;
  dietTags: ReadonlyArray<string>;
  /** The cooked batch and its number of servings; with `energyKcal` they give the portion in grams. */
  batch?: { weightGrams: Decimal; servings: number };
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
  /**
   * Task 320 (F-112): the selected weekday and meal pairs; `meal` is the index in `meals`. Left out: every meal of every
   * day. A meal that is not selected gets no recipe.
   */
  planned?: ReadonlyArray<{ weekday: Weekday; meal: number }>;
};

export type PlanDayTarget = { energyKcal: Decimal; proteinG: Decimal; carbohydrateG: Decimal; fatG: Decimal };
export type PlanDay = {
  date: CivilDate;
  dayType: DayType;
  target: PlanDayTarget;
  meals: PlanRecipe[];
  /** With `PlanInput.planned` only: the index in `PlanInput.meals` of each entry of `meals`. */
  mealIndexes?: number[];
};
export type DraftPlan = {
  status: 'draft';
  days: PlanDay[];
  /** Grams of cooked food by recipe id, for the recipes the serving rule scaled (Question 888). */
  portions?: Readonly<Record<string, Decimal>>;
};

export type PlanError =
  | { kind: 'missing_target'; field: 'energy' | 'proteinG' | 'carbohydrateG' }
  /** The factors are per kcal and nothing is converted (D-302). */
  | { kind: 'unit_not_supported' }
  /** Protein and carbohydrate alone exceed the energy target on a day of this type: no fat value balances it. */
  | { kind: 'target_conflict'; dayType: DayType }
  | Invalid<'meals'>
  | { kind: 'no_recipes' }
  | { kind: 'no_recipe_for_meal'; mealType: string };

/** Quarter servings: 0.5..2 servings in steps of 0.25 (Question 888). */
const MIN_QUARTERS = '2' as Decimal;
const MAX_QUARTERS = '8' as Decimal;

/**
 * Grams of one recipe at one meal: the servings nearest to the meal's equal share of the day's kcal. Every day has the
 * same energy target, so a recipe has one portion. Undefined when the recipe lacks the values of a serving.
 */
function scaledGrams(recipe: PlanRecipe, dayKcal: Decimal, mealsPerDay: number): Decimal | undefined {
  const { energyKcal, batch } = recipe;
  if (energyKcal === undefined || batch === undefined) return undefined;
  if (compareDecimals(energyKcal, '0' as Decimal) <= 0) return undefined;
  const nearest = divideRounded(
    multiplyDecimals(dayKcal, '4' as Decimal),
    multiplyDecimals(energyKcal, String(mealsPerDay) as Decimal),
    0,
  );
  const quarters =
    compareDecimals(nearest, MIN_QUARTERS) < 0
      ? MIN_QUARTERS
      : compareDecimals(nearest, MAX_QUARTERS) > 0
        ? MAX_QUARTERS
        : nearest;
  const grams = divideRounded(
    multiplyDecimals(batch.weightGrams, quarters),
    String(batch.servings * 4) as Decimal,
    1,
  );
  return compareDecimals(grams, '0' as Decimal) > 0 ? grams : undefined;
}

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
  const end = addDays(weekStartOf(input.today), 6);
  const dates: CivilDate[] = [];
  for (let date = input.today; date <= end; date = addDays(date, 1)) dates.push(date);
  const isPlanned = (weekday: Weekday, meal: number): boolean =>
    input.planned === undefined || input.planned.some((p) => p.weekday === weekday && p.meal === meal);
  // Only a meal planned on some day of the plan needs a recipe.
  const pools: ({ mealType: string; first: PlanRecipe; recipes: PlanRecipe[] } | null)[] = [];
  for (const [meal, mealType] of input.meals.entries()) {
    if (!dates.some((date) => isPlanned(weekdayOf(date), meal))) {
      pools.push(null);
      continue;
    }
    const recipes = eligible.filter((recipe) => recipe.mealType === mealType);
    const [first] = recipes;
    if (first === undefined) return err({ kind: 'no_recipe_for_meal', mealType });
    pools.push({ mealType, first, recipes });
  }
  if (pools.every((pool) => pool === null)) return err({ kind: 'invalid', field: 'meals', code: 'none_planned' });

  const used = new Map<string, number>();
  const days: PlanDay[] = [];
  for (const date of dates) {
    const dayType = input.dayTypes[weekdayOf(date)];
    const carbohydrate = multiplyDecimals(carbohydrateG, CARBOHYDRATE_FACTORS[dayType]);
    const otherEnergy = addDecimals(
      multiplyDecimals(proteinG, MACRO_ENERGY_FACTORS.protein),
      multiplyDecimals(carbohydrate, MACRO_ENERGY_FACTORS.carbohydrate),
    );
    if (compareDecimals(otherEnergy, energy.value) > 0) return err({ kind: 'target_conflict', dayType });
    const fatEnergy = addDecimals(energy.value, multiplyDecimals(otherEnergy, '-1' as Decimal));
    const meals: PlanRecipe[] = [];
    const mealIndexes: number[] = [];
    for (const [meal, pool] of pools.entries()) {
      if (pool === null || !isPlanned(weekdayOf(date), meal)) continue;
      const turn = used.get(pool.mealType) ?? 0;
      used.set(pool.mealType, turn + 1);
      meals.push(pool.recipes[turn % pool.recipes.length] ?? pool.first);
      mealIndexes.push(meal);
    }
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
      ...(input.planned === undefined ? {} : { mealIndexes }),
    });
  }
  const portions: Record<string, Decimal> = {};
  for (const recipe of days.flatMap((day) => day.meals)) {
    const grams = scaledGrams(recipe, energy.value, input.meals.length);
    if (grams !== undefined) portions[recipe.id] = grams;
  }
  return ok({ status: 'draft', days, ...(Object.keys(portions).length === 0 ? {} : { portions }) });
}

/** What a stored plan needs and the generator does not decide. A recipe it did not scale has no default portion. */
export type DraftChoices = {
  /** The meal slot of each meal of a day, in the order of `PlanInput.meals`. */
  mealSlotIds: ReadonlyArray<Uuid>;
  /** The portion, by id, of each recipe the draft has none for: grams of cooked food. */
  portions: Readonly<Record<string, Decimal>>;
  /** Task 320: the planned weekday and slot pairs of the whole week, stored with the plan. */
  plannedSlots?: PlannedSlot[];
};

export type DraftSaveError =
  { kind: 'empty_draft' } | { kind: 'missing_slot'; meal: number } | { kind: 'missing_portion'; recipeId: string };

/** The draft as a create of the plan command: the week of its first day, one item per meal of each of its days. */
export function draftToPlanInput(draft: DraftPlan, choices: DraftChoices): Result<MealPlanInput, DraftSaveError> {
  const [start] = draft.days;
  if (start === undefined) return err({ kind: 'empty_draft' });
  const items: MealPlanItemInput[] = [];
  for (const day of draft.days) {
    for (const [position, recipe] of day.meals.entries()) {
      const meal = day.mealIndexes?.[position] ?? position;
      const mealSlotId = choices.mealSlotIds[meal];
      if (mealSlotId === undefined) return err({ kind: 'missing_slot', meal });
      const portion = draft.portions?.[recipe.id] ?? choices.portions[recipe.id];
      if (portion === undefined) return err({ kind: 'missing_portion', recipeId: recipe.id });
      items.push({ weekday: weekdayOf(day.date), mealSlotId, recipeId: recipe.id as Uuid, portion });
    }
  }
  return ok({
    weekStart: weekStartOf(start.date),
    source: 'generator',
    items,
    ...(choices.plannedSlots === undefined ? {} : { plannedSlots: choices.plannedSlots }),
  });
}

/** Decimals of the fat grams of a plan built from the app. */
export const PLAN_FAT_PLACES = 1;

/** Task 321 (F-129): the generator input with a goal record instead of targets. */
export type GoalPlanInput = Omit<PlanInput, 'targets' | 'dayTypes'> & {
  goal: FoodGoal | null;
  /** The day types the recorded rule (Question 820) scales by; null: the goal has no rule to apply. */
  dayTypes: PlanInput['dayTypes'] | null;
};

export type GoalPlanError = PlanError | { kind: 'rule_missing' };

/**
 * A draft week from a goal: its amounts are the targets, unchanged. The only recorded rule is the carbohydrate factor of
 * a day type (Question 820); "goal rules are set by the trainer" (Question 106) has no content, so none is applied and
 * a call without day types is refused.
 */
export function generatePlanFromGoal(input: GoalPlanInput): Result<DraftPlan, GoalPlanError> {
  const { goal, dayTypes, ...rest } = input;
  if (goal === null) return err({ kind: 'missing_target', field: 'energy' });
  if (dayTypes === null) return err({ kind: 'rule_missing' });
  const { energy, proteinG, carbohydrateG } = goal;
  return generatePlan({ ...rest, dayTypes, targets: { energy, proteinG, carbohydrateG } });
}
