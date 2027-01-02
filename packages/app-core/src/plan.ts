// Weekly meal plan (F-109 to F-113) and weekly budget (F-107) logic the web and the Expo app share (ADR-041): the one read
// of the plan screens, the plan of a week, names and lines of its items, the input of a save, the add-meal check, the
// generator screen's draft (ADR-048) and the figures of the budget section.
import {
  draftToPlanInput,
  formatEnergy,
  generatePlan,
  generatePlanFromGoal,
  PLAN_FAT_PLACES,
  readDecimal,
  readOrSeedMealSlots,
  resolveGoal,
  type BudgetRemaining,
  type DayType,
  type DraftPlan,
  type FoodGoal,
  type FoodMealSlots,
  type FoodPersonalFoods,
  type FoodPlans,
  type FoodRecipes,
  type GoalPlanError,
  type MealPlan,
  type MealPlanInput,
  type MealPlanItem,
  type MealPlanItemInput,
  type MealSlot,
  type PersonalFood,
  type PlanInput,
  type PlanItemEnergy,
  type PlanTemplate,
  type Recipe,
  type RecipeSummary,
  type Weekday,
} from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage, MEASURE_KEY } from '@reps/i18n/food-keys';
import { tPlan } from '@reps/i18n/food-plan';
import { tPlanTemplates } from '@reps/i18n/plan-templates';
import { tSlot } from '@reps/i18n/w4food';
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { decimalText, energyText } from './food.ts';

export const PLAN_WEEKDAYS: ReadonlyArray<Weekday> = [1, 2, 3, 4, 5, 6, 7];

export interface PlanAdapters {
  plans: FoodPlans;
  personalFoods: Pick<FoodPersonalFoods, 'listPersonalFoods'>;
  recipes: Pick<FoodRecipes, 'listRecipes'>;
  mealSlots: FoodMealSlots;
}

export type PlanData = { plans: MealPlan[]; foods: PersonalFood[]; recipes: Recipe[]; slots: MealSlot[] };

/** The owner's plans, foods, recipes and meal slots in one read; the first refusal is the answer. */
export async function readPlanData({ plans, personalFoods, recipes, mealSlots }: PlanAdapters, accountId: AccountId) {
  const [listed, foods, made, slots] = await Promise.all([
    plans.listPlans({ accountId }),
    personalFoods.listPersonalFoods({ accountId }),
    recipes.listRecipes({ accountId }),
    readOrSeedMealSlots(mealSlots, accountId),
  ]);
  if (!listed.ok) return listed;
  if (!foods.ok) return foods;
  if (!made.ok) return made;
  if (!slots.ok) return slots;
  return ok({ plans: listed.value, foods: foods.value, recipes: made.value, slots: slots.value });
}

export { weekPlan } from '@reps/domain-food';

/** The listed plans with each newer command answer in place of the one read before. */
export function withAnswers(plans: ReadonlyArray<MealPlan>, answered: Iterable<MealPlan>): MealPlan[] {
  const byId = new Map(plans.map((plan) => [plan.id, plan]));
  for (const plan of answered) {
    if ((byId.get(plan.id)?.revision ?? 0) < plan.revision) byId.set(plan.id, plan);
  }
  return [...byId.values()];
}

/** The recipe's or the food's name; a deleted food has none. */
export function itemName(data: PlanData, item: Pick<MealPlanItem, 'recipeId' | 'foodId'>): string {
  const found = item.recipeId
    ? data.recipes.find((recipe) => recipe.id === item.recipeId)
    : data.foods.find((food) => food.id === item.foodId);
  return found?.name ?? t('food.entry.unnamed');
}

/** The items of one weekday in meal order (an item whose meal was deleted comes last), then in saved order. */
export function dayItems<T extends Pick<MealPlanItem, 'weekday' | 'mealSlotId'>>(
  items: ReadonlyArray<T>,
  slots: ReadonlyArray<MealSlot>,
  weekday: number,
): T[] {
  const place = (item: T): number => slots.find((slot) => slot.id === item.mealSlotId)?.position ?? Infinity;
  return items.filter((item) => item.weekday === weekday).sort((a, b) => place(a) - place(b) || 0);
}

/** A whole-plan save (C-FO-81): the kept unlocked items as they are, then the added ones; the server keeps the locked. */
export function planSaveInput(
  plan: MealPlan | null,
  weekStart: CivilDate,
  kept: MealPlan['items'],
  more: MealPlanItemInput[],
): MealPlanInput {
  return {
    weekStart,
    items: [
      ...kept.map(
        ({ weekday, mealSlotId, recipeId, foodId, portion }) =>
          ({
            weekday,
            mealSlotId: mealSlotId as Uuid,
            portion,
            ...(recipeId === null ? { foodId: foodId as Uuid } : { recipeId }),
          }) as MealPlanItemInput,
      ),
      ...more,
    ],
    ...(plan ? { planId: plan.id, baseRevision: plan.revision } : {}),
  };
}

const positive = (raw: string): Decimal | null => {
  const value = readDecimal(raw);
  return value !== null && compareDecimals(value, '0' as Decimal) > 0 ? value : null;
};

export type AddMealForm = {
  /** `r:<recipe id>` or `f:<food id>`. */
  reference: string | null;
  slot: Uuid | null;
  days: ReadonlySet<Weekday>;
  portion: string;
};
/** The message of each refused field, already translated. */
export type AddMealErrors = Partial<Record<'reference' | 'slot' | 'days' | 'portion', string>>;

/** One item per chosen day, or the refused fields. */
export function addedItems(form: AddMealForm): Result<MealPlanItemInput[], AddMealErrors> {
  const { reference, slot, days, portion } = form;
  const amount = readDecimal(portion);
  const above = amount !== null && compareDecimals(amount, '0' as Decimal) > 0;
  const found: AddMealErrors = {};
  if (reference === null) found.reference = tPlan('food.plan.choiceNeeded');
  if (slot === null) found.slot = tPlan('food.plan.choiceNeeded');
  if (days.size === 0) found.days = t('food.routine.needDay');
  if (!above) found.portion = t(amount === null ? 'form.number' : 'food.form.portionPositive');
  if (reference === null || slot === null || days.size === 0 || amount === null || !above) {
    return { ok: false, error: found };
  }
  const id = reference.slice(2) as Uuid;
  return ok(
    PLAN_WEEKDAYS.filter((day) => days.has(day)).map((weekday) => ({
      weekday,
      mealSlotId: slot,
      portion: amount,
      ...(reference.startsWith('r:') ? { recipeId: id } : { foodId: id }),
    })),
  );
}

/** "250 g · 420 kcal": the planned amount, and its energy when the view has one (ADR-052). */
export function planItemMeta(data: PlanData, item: MealPlanItem, energy: PlanItemEnergy | undefined): string {
  const food = data.foods.find((f) => f.id === item.foodId);
  const amount = `${decimalText(item.portion)} ${t(MEASURE_KEY[food?.basis === 'per_100_ml' ? 'mL' : 'g'])}`;
  return energy?.energyValue && energy.energyUnit
    ? `${amount} · ${energyText(energy.energyValue, energy.energyUnit)}`
    : amount;
}

/** "Mic dejun · Terci": the meal and what is planned in it. */
export function planRowTitle(data: PlanData, item: MealPlanItem): string {
  const slot = data.slots.find((s) => s.id === item.mealSlotId)?.label ?? tSlot('food.meals.slotNone');
  return `${slot} · ${itemName(data, item)}`;
}

export type TrainingWeek = Partial<Record<Weekday, DayType>>;

/** The day type of each weekday that has a rule; a week without any is empty, and no day is assumed to be rest. */
export function trainingWeekOf(days: ReadonlyArray<{ weekday: Weekday; dayType: DayType }>): TrainingWeek {
  const week: TrainingWeek = {};
  for (const day of days) week[day.weekday] = day.dayType;
  return week;
}

export type PlanVariant = 'goal' | 'slots' | 'training';
export const PLAN_TITLE_KEY = {
  goal: 'food.plan.generate.title',
  slots: 'food.plan.slots.title',
  training: 'food.plan.training.title',
} as const;

export type PlanDraftForm = {
  variant: PlanVariant;
  /** The weekday by meal grid is on (F-112). */
  grid: boolean;
  goal: FoodGoal | null;
  /** The first day of the draft: today, or next Monday. */
  start: CivilDate;
  dayTypes: TrainingWeek;
  /** Typed targets; unused in the `goal` variant. */
  targets: { energy: string; protein: string; carbs: string };
  /** `<weekday> <slot id>` of each meal not planned. */
  off: ReadonlySet<string>;
  /** `<slot id> <recipe id>` of each recipe chosen for a meal. */
  chosen: ReadonlySet<string>;
  /** `listSummaries` by recipe id: the values of one serving (Question 888). */
  summaries?: ReadonlyMap<Uuid, RecipeSummary>;
  /** Typed grams of a portion by recipe id, for a recipe without the values of a serving. */
  portions: Readonly<Record<string, string>>;
  slots: ReadonlyArray<MealSlot>;
  recipes: ReadonlyArray<Recipe>;
};

/** What the serving rule reads of a recipe: kcal of one serving, the cooked batch and its servings. */
function servingOf(recipe: Recipe, summary: RecipeSummary | undefined) {
  if (summary?.per !== 'portion' || summary.energyUnit !== 'kcal' || !summary.portions) return null;
  if (!recipe.batchWeightGrams) return null;
  return { energyKcal: summary.energy, batch: { weightGrams: recipe.batchWeightGrams, servings: summary.portions } };
}

/** The recipes whose portion the client types: no rule can scale them. */
export function typedPortionRecipes(
  recipes: ReadonlyArray<Recipe>,
  summaries: ReadonlyMap<Uuid, RecipeSummary>,
): Recipe[] {
  return recipes.filter((recipe) => servingOf(recipe, summaries.get(recipe.id)) === null);
}

/** The recipes chosen for at least one meal. */
export function chosenRecipes(
  recipes: ReadonlyArray<Recipe>,
  slots: ReadonlyArray<MealSlot>,
  chosen: ReadonlySet<string>,
): Recipe[] {
  return recipes.filter((recipe) => slots.some((slot) => chosen.has(`${slot.id} ${recipe.id}`)));
}

function draftFailure(failure: GoalPlanError, form: PlanDraftForm): string {
  switch (failure.kind) {
    case 'missing_target':
      return form.variant === 'goal' && form.goal === null
        ? tPlan('food.plan.generate.noGoal')
        : form.variant === 'goal'
          ? tPlan('food.plan.generate.goalIncomplete')
          : tPlan('food.plan.generate.needTargets');
    case 'unit_not_supported':
      return tPlan('food.plan.generate.unit');
    case 'target_conflict':
      return tPlan('food.plan.generate.conflict', { dayType: tPlan(`food.plan.generate.${failure.dayType}`) });
    case 'invalid':
      return tPlan(failure.code === 'too_few' ? 'food.plan.generate.tooFewMeals' : 'food.plan.generate.nonePlanned');
    case 'no_recipes':
      return tPlan('food.plan.generate.noRecipes');
    case 'no_recipe_for_meal': {
      const label = form.slots.find((slot) => slot.id === failure.mealType)?.label ?? '';
      return tPlan('food.plan.generate.noRecipeFor', { meal: label });
    }
    case 'rule_missing':
      return tPlan('food.plan.generate.ruleMissing');
  }
}

/** The draft week and the input that saves it, or the message to show. Nothing is sent. */
export function buildPlanDraft(form: PlanDraftForm): Result<{ draft: DraftPlan; input: MealPlanInput }, string> {
  const { variant, grid, goal, start, dayTypes, targets, off, chosen, portions, slots, recipes } = form;
  const summaries = form.summaries ?? new Map<Uuid, RecipeSummary>();
  const refuse = (error: string) => ({ ok: false, error }) as const;
  if (!PLAN_WEEKDAYS.every((day) => dayTypes[day] !== undefined)) {
    return refuse(tPlan('food.plan.generate.needDayTypes'));
  }
  const types = dayTypes as PlanInput['dayTypes'];
  const planned = PLAN_WEEKDAYS.flatMap((weekday) =>
    slots.flatMap((slot, meal) => (off.has(`${weekday} ${slot.id}`) ? [] : [{ weekday, meal, mealSlotId: slot.id }])),
  );
  const base = {
    today: start,
    meals: slots.map((slot) => slot.id as string),
    recipes: slots.flatMap((slot) =>
      recipes
        .filter((recipe) => chosen.has(`${slot.id} ${recipe.id}`))
        .map((recipe) => ({
          id: recipe.id,
          name: recipe.name,
          mealType: slot.id,
          allergens: [],
          dietTags: [],
          ...servingOf(recipe, summaries.get(recipe.id)),
        })),
    ),
    allergens: [],
    dietTags: [],
    places: PLAN_FAT_PLACES,
    ...(grid ? { planned: planned.map(({ weekday, meal }) => ({ weekday, meal })) } : {}),
  };
  let result: Result<DraftPlan, GoalPlanError>;
  if (variant === 'goal') {
    result = generatePlanFromGoal({ ...base, goal, dayTypes: types });
  } else {
    const energy = positive(targets.energy);
    result = generatePlan({
      ...base,
      dayTypes: types,
      targets: {
        energy: energy === null ? null : { value: energy, unit: 'kcal' },
        proteinG: positive(targets.protein),
        carbohydrateG: positive(targets.carbs),
      },
    });
  }
  if (!result.ok) return refuse(draftFailure(result.error, form));
  const amounts: Record<string, Decimal> = {};
  for (const recipe of chosenRecipes(recipes, slots, chosen)) {
    const value = positive(portions[recipe.id] ?? '');
    if (value !== null) amounts[recipe.id] = value;
  }
  const input = draftToPlanInput(result.value, {
    mealSlotIds: slots.map((slot) => slot.id),
    portions: amounts,
    ...(grid && off.size > 0
      ? { plannedSlots: planned.map(({ weekday, mealSlotId }) => ({ weekday, mealSlotId })) }
      : {}),
  });
  if (!input.ok) return refuse(tPlan('food.plan.generate.needPortions'));
  return ok({ draft: result.value, input: input.value });
}

/** Over budget only when the shown whole number is above zero: -0.4 kcal reads as 0 left, not "over by 0". */
export function budgetOver(remaining: BudgetRemaining | null): { over: boolean; shown: string } {
  const shown =
    remaining?.kind === 'budget' && remaining.over
      ? formatEnergy(remaining.remaining.replace('-', '') as typeof remaining.remaining)
      : '0';
  return { over: remaining?.kind === 'budget' && remaining.over && shown !== '0', shown };
}

/** The message of a refused weekly budget save. */
export function budgetMessage(error: { readonly kind: string }): MessageKey {
  return error.kind === 'offline'
    ? 'error.offlineWrite'
    : error.kind === 'invalid'
      ? 'food.budget.invalid'
      : error.kind === 'unconfirmed'
        ? 'food.form.unconfirmed'
        : 'error.generic';
}

/** "Obiectiv: Slăbire · Mese pe zi: 4"; a goal the app has no name for is left out. */
export function templateDetail({ goal, meals }: PlanTemplate): string {
  const params = { meals: String(meals) };
  return goal === 'lose' || goal === 'maintain' || goal === 'gain'
    ? tPlanTemplates('planTemplates.detail', { ...params, goal: tPlanTemplates(`planTemplates.goal.${goal}`) })
    : tPlanTemplates('planTemplates.meals', params);
}

/** The meals of a template in its own order (migration 20270101120000): they fill the account's meals by position. */
export const templateOrder = ({ meals }: PlanTemplate): string | null =>
  meals === 3 || meals === 4 || meals === 5 ? tPlanTemplates(`planTemplates.order.${meals}`) : null;

/** The daily kcal a template is scaled to: the client's own goal, else the trainer's. A kJ goal scales nothing. */
export function templateTarget(goals: FoodGoal[], today: CivilDate): Decimal | undefined {
  const goal =
    resolveGoal({ goals, date: today, setBy: 'client' }) ?? resolveGoal({ goals, date: today, setBy: 'trainer' });
  return goal?.energy.unit === 'kcal' ? goal.energy.value : undefined;
}

/** The message of a refused template; `meals` is what the template needs, `slots` what the account has. */
export function templateFailure(
  error: { readonly kind: string; readonly field?: string; readonly current?: MealPlan },
  { meals, slots }: { meals: number; slots: number },
): string {
  if (error.kind === 'stale_revision') {
    return tPlanTemplates(error.current?.source === 'trainer' ? 'planTemplates.trainer' : 'planTemplates.changed');
  }
  if (error.kind === 'invalid' && error.field === 'mealSlots') {
    return tPlanTemplates('planTemplates.slots', { meals: String(meals), slots: String(slots) });
  }
  if (error.kind === 'not_found') return tPlanTemplates('planTemplates.gone');
  if (error.kind === 'unconfirmed') return tPlanTemplates('planTemplates.unconfirmed');
  return t(baseCommandMessage(error) ?? 'error.generic');
}

/** Whether every own food of the plan is in the read: applying a template may have just created some. */
export const hasPlanFoods = (data: PlanData, plan: MealPlan): boolean =>
  plan.items.every((item) => item.foodId === null || data.foods.some((food) => food.id === item.foodId));

/** The seven days of a plan with one line per meal, as a draft is read before it is activated. */
export function planWeekLines(data: PlanData, plan: MealPlan) {
  return PLAN_WEEKDAYS.map((weekday) => ({
    weekday,
    date: addDays(plan.weekStart, weekday - 1),
    meals: dayItems<MealPlanItem>(plan.items, data.slots, weekday).map((item) => ({
      id: item.id,
      text: `${planRowTitle(data, item)} · ${planItemMeta(data, item, undefined)}`,
    })),
  }));
}
