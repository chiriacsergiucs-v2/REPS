// What the plan screens (SCR-082, SCR-086) read and share: the owner's plans, foods, recipes and meal slots in one load,
// the plan of a week and the name of an item. A command's answer is held beside the read so the screen shows it at once;
// whichever of the two has the higher revision wins, so a later read is never hidden by an older answer.
import { useCallback, useState } from 'react';
import type { MealPlan } from '@reps/domain-food';
import { readPlanData, weekPlan, withAnswers, type PlanAdapters, type PlanData } from '@reps/app-core/plan';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { useLoad, type Load } from '../../../ui-kit/index.ts';

export { dayItems, itemName, weekPlan, type PlanAdapters, type PlanData } from '@reps/app-core/plan';

export interface PlanWeeks {
  load: Load<PlanData>;
  reload(): void;
  /** One read outside `load`, whose failure the caller shows. */
  read(): ReturnType<typeof readPlanData>;
  /** The plan of the week that starts on `weekStart`: the active one, else the newest. */
  planOf(data: PlanData, weekStart: CivilDate): MealPlan | null;
  /** Holds a command's answer (a save, a lock, a swap, or the current plan of a stale revision). */
  adopt(plan: MealPlan): void;
}

export function usePlanWeeks(adapters: PlanAdapters, accountId: AccountId): PlanWeeks {
  const { plans, personalFoods, recipes, mealSlots } = adapters;
  const read = useCallback(
    () => readPlanData({ plans, personalFoods, recipes, mealSlots }, accountId),
    [plans, personalFoods, recipes, mealSlots, accountId],
  );
  const [load, reload] = useLoad<PlanData, { readonly kind: string }>(read);
  const [answered, setAnswered] = useState<ReadonlyMap<string, MealPlan>>(new Map());

  const adopt = useCallback((plan: MealPlan) => setAnswered((prev) => new Map(prev).set(plan.id, plan)), []);
  const planOf = (data: PlanData, weekStart: CivilDate): MealPlan | null =>
    weekPlan(withAnswers(data.plans, answered.values()), weekStart);
  return { load, reload, read, planOf, adopt };
}
