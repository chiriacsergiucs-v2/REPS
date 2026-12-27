// Target progress of SCR-011 (F-095; screens.md › SCR-011; D-484): for each nutrient and for water the day's logged
// amount against the target that applies to the date (a weekday target wins over an every-day target). Water comes from
// the water entries (F-091). Amounts only: no recommendation. Passed to the day as a slot when F-095 is enabled.
// A failed read is never shown as 0 or as nothing (QG-15, Task 877; native: features/food/DaySections.tsx).
import { targetLines } from '@reps/app-core/food-targets';
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import type { DayNutrients, NutrientTarget } from '@reps/domain-food/model';
import { readFailureText, ReadError } from '../../../ui-kit/index.ts';
import type { FoodContext } from './shared.ts';
import './food.css';

export function TargetProgress(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [stored, setStored] = useState<{
    key: string;
    targets: NutrientTarget[];
    nutrients: DayNutrients | null;
    waterMl: number | null;
    /** A failed targets read; a failed nutrients or water read is said on its target's line (QG-15). */
    error: { readonly kind: string } | undefined;
  } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = `${accountId}:${date}`;
  useEffect(() => {
    let live = true;
    void Promise.all([
      data.getNutrientTargets({ accountId }),
      data.getDayNutrients({ date, accountId }),
      data.getWaterDay({ date, accountId }),
    ]).then(([found, day, water]) => {
      if (!live) return;
      setStored({
        key,
        targets: found.ok ? found.value : [],
        nutrients: day.ok ? day.value : null,
        waterMl: water.ok ? water.value.totalMl : null,
        error: found.ok ? undefined : found.error,
      });
    });
    return () => {
      live = false;
    };
  }, [data, key, accountId, date, reloadKey, attempt]);
  const view = stored?.key === key ? stored : null;
  const lines = view ? targetLines({ ...view, date }) : [];
  if (view?.error) {
    return <ReadError text={readFailureText(view.error)} onRetry={() => setAttempt((n) => n + 1)} />;
  }
  if (lines.length === 0) return null;
  return (
    <ul className="food__list" aria-label={t('food.targets.title')}>
      {lines.map((line) => (
        <li key={line} className="food__entry">
          <span className="food__entry-text">{line}</span>
        </li>
      ))}
    </ul>
  );
}
