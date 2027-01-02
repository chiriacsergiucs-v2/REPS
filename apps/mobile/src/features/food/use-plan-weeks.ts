// The read the plan screens share (web: food/ui/plan-week.ts): one load of plans, foods, recipes and meal slots. A command's
// answer is held beside the read; whichever has the higher revision wins.
import { readPlanData, weekPlan, withAnswers, type PlanData } from '@reps/app-core/plan';
import { foodMealSlots, foodPersonalFoods, foodPlans, foodRecipes, type MealPlan } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { useCallback, useState } from 'react';
import { strengthRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';

const ADAPTERS = {
  plans: foodPlans,
  personalFoods: foodPersonalFoods,
  recipes: foodRecipes,
  mealSlots: foodMealSlots,
};

export function usePlanWeeks(accountId: AccountId | null) {
  const read = useCallback(() => readPlanData(ADAPTERS, accountId as AccountId), [accountId]);
  const [load, reload] = useLoad(read, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const [answered, setAnswered] = useState<ReadonlyMap<string, MealPlan>>(new Map());
  const adopt = useCallback((plan: MealPlan) => setAnswered((prev) => new Map(prev).set(plan.id, plan)), []);
  const planOf = (data: PlanData, weekStart: CivilDate): MealPlan | null =>
    weekPlan(withAnswers(data.plans, answered.values()), weekStart);
  return { load, reload, read, planOf, adopt };
}
