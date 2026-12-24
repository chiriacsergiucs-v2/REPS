// What the plan screens (SCR-082, SCR-086) read and share: the owner's plans, foods, recipes and meal slots in one load,
// the plan of a week and the name of an item. A command's answer is held beside the read so the screen shows it at once;
// whichever of the two has the higher revision wins, so a later read is never hidden by an older answer.
import { useCallback, useState } from 'react';
import { t } from '@reps/i18n';
import {
  readOrSeedMealSlots,
  type FoodMealSlots,
  type FoodPersonalFoods,
  type FoodPlans,
  type FoodRecipes,
  type MealPlan,
  type MealPlanItem,
  type MealSlot,
  type PersonalFood,
  type Recipe,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { useLoad, type Load } from '../../../ui-kit/index.ts';

export interface PlanAdapters {
  plans: FoodPlans;
  personalFoods: Pick<FoodPersonalFoods, 'listPersonalFoods'>;
  recipes: Pick<FoodRecipes, 'listRecipes'>;
  mealSlots: FoodMealSlots;
}

export type PlanData = { plans: MealPlan[]; foods: PersonalFood[]; recipes: Recipe[]; slots: MealSlot[] };

export interface PlanWeeks {
  load: Load<PlanData>;
  reload(): void;
  /** The plan of the week that starts on `weekStart`: the active one, else the newest. */
  planOf(data: PlanData, weekStart: CivilDate): MealPlan | null;
  /** Holds a command's answer (a save, a lock, a swap, or the current plan of a stale revision). */
  adopt(plan: MealPlan): void;
}

export function usePlanWeeks(adapters: PlanAdapters, accountId: AccountId): PlanWeeks {
  const { plans, personalFoods, recipes, mealSlots } = adapters;
  const read = useCallback(async () => {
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
  }, [plans, personalFoods, recipes, mealSlots, accountId]);
  const [load, reload] = useLoad<PlanData, { readonly kind: string }>(read);
  const [answered, setAnswered] = useState<ReadonlyMap<string, MealPlan>>(new Map());

  const adopt = useCallback((plan: MealPlan) => setAnswered((prev) => new Map(prev).set(plan.id, plan)), []);
  const planOf = (data: PlanData, weekStart: CivilDate): MealPlan | null => {
    const byId = new Map(data.plans.map((plan) => [plan.id, plan]));
    for (const plan of answered.values()) {
      if ((byId.get(plan.id)?.revision ?? 0) < plan.revision) byId.set(plan.id, plan);
    }
    return weekPlan([...byId.values()], weekStart);
  };
  return { load, reload, planOf, adopt };
}

/** The plan of the week that starts on `weekStart`: the active one, else the newest. */
export function weekPlan(plans: ReadonlyArray<MealPlan>, weekStart: string): MealPlan | null {
  const week = plans.filter((plan) => plan.weekStart === weekStart);
  return week.find((plan) => plan.status === 'active') ?? week.at(-1) ?? null;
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
