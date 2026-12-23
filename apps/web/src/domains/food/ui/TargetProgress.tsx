// Target progress of SCR-011 (F-095; screens.md › SCR-011; D-484): for each nutrient and for water the day's logged
// amount against the target that applies to the date (a weekday target wins over an every-day target). Water comes from
// the water entries (F-091). Amounts only: no recommendation. Passed to the day as a slot when F-095 is enabled.
// A failed read is never shown as 0 or as nothing (QG-15, Task 877; native: features/food/DaySections.tsx).
import { useEffect, useState, type ReactElement } from 'react';
import { LOCALE, t } from '@reps/i18n';
import { tW2Mobile } from '@reps/i18n/w2mobile';
import type { CivilDate } from '@reps/shared/time';
import {
  formatAmount,
  resolveTarget,
  TARGET_NUTRIENTS,
  type DayNutrients,
  type NutrientTarget,
} from '@reps/domain-food/model';
import { Button, readFailureText } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, type FoodContext } from './shared.ts';
import './food.css';

const mlFormat = new Intl.NumberFormat(LOCALE);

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
  const lines = TARGET_NUTRIENTS.flatMap((nutrient) => {
    const target = view ? resolveTarget({ targets: view.targets, nutrient, date }) : null;
    if (!view || !target) return [];
    const values = {
      nutrient: t(NUTRIENT_LABEL[nutrient]),
      target: nutrient === 'water' ? mlFormat.format(Number(target.amount)) : formatAmount(target.amount),
      unit: t(AMOUNT_UNIT_KEY[target.unit]),
    };
    if (nutrient === 'water') {
      if (view.waterMl === null) return [tW2Mobile('food.progress.targetUnread', values)];
      return [t('food.progress.target', { ...values, logged: mlFormat.format(view.waterMl) })];
    }
    if (view.nutrients === null) return [tW2Mobile('food.progress.targetUnread', values)];
    const line = view.nutrients.lines.find((l) => l.nutrient === nutrient);
    // BR-008: a nutrient no entry carries is unknown, never 0 (water is its own log and has a real zero).
    const entered = (line?.entriesWithValue ?? 0) > 0;
    const logged = formatAmount(line?.total ?? ('0' as never));
    return [t(entered ? 'food.progress.target' : 'food.progress.targetNone', { ...values, logged })];
  });
  if (view?.error) {
    return (
      <div>
        <p role="alert">{readFailureText(view.error)}</p>
        <Button variant="secondary" onPress={() => setAttempt((n) => n + 1)}>
          {t('action.retry')}
        </Button>
      </div>
    );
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
