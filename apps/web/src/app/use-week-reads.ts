// The two week views of one Monday, each loading and failing on its own (weekly summary and recall sheet).
import { useCallback, useEffect, useState } from 'react';
import type { CivilDate } from '@reps/shared/time';
import type { FoodWeekReads, WeekTotals } from '../domains/food/index.ts';
import type { StrengthWeekReads, WeekSummary } from '../domains/strength/index.ts';
import type { Load } from '../ui-kit/index.ts';

export function useWeekReads(food: FoodWeekReads, strength: StrengthWeekReads, weekStart: CivilDate, attempt = 0) {
  const [foodState, setFoodState] = useState<Load<WeekTotals>>({ status: 'loading' });
  const [strengthState, setStrengthState] = useState<Load<WeekSummary | null>>({ status: 'loading' });

  useEffect(() => {
    let live = true;
    void food.getWeekTotals(weekStart).then((r) => {
      if (live) setFoodState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    void strength.getWeekSummary(weekStart).then((r) => {
      if (live) setStrengthState(r.ok ? { status: 'ready', value: r.value } : { status: 'error', error: r.error });
    });
    return () => {
      live = false;
    };
  }, [food, strength, weekStart, attempt]);

  /** Back to loading, before another week is read. */
  const reset = useCallback(() => {
    setFoodState({ status: 'loading' });
    setStrengthState({ status: 'loading' });
  }, []);

  return { foodState, strengthState, setFoodState, setStrengthState, reset };
}
