// Nutrient totals of SCR-011 (F-094; screens.md › SCR-011; D-483): per nutrient the total of the entered values and
// how many entries carry no value. A nutrient no entry has is not shown; a missing value is never counted as 0.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { formatAmount, NUTRIENT_UNIT, type DayNutrients } from '@reps/domain-food/model';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, type FoodContext } from './shared.ts';
import { withoutText } from '@reps/i18n/food-keys';
import { readFailureText, ReadError } from '../../../ui-kit/index.ts';
import './food.css';

export { withoutText };

export function NutrientTotals(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [day, setDay] = useState<DayNutrients | null>(null);
  const [error, setError] = useState<{ readonly kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.getDayNutrients({ date, accountId }).then((result) => {
      if (!live) return;
      // A failed read drops the totals read before it: they are older than the list next to them (QG-15).
      setDay(result.ok ? result.value : null);
      setError(result.ok ? null : result.error);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey, attempt]);
  if (error) return <ReadError text={readFailureText(error)} onRetry={() => setAttempt((n) => n + 1)} />;
  const lines = day?.lines.filter((line) => line.entriesWithValue > 0) ?? [];
  if (lines.length === 0) return null;
  return (
    <ul className="food__list" aria-label={t('food.nutrient.section')}>
      {lines.map((line) => (
        <li key={line.nutrient} className="food__entry">
          <span className="food__entry-text">
            {t('food.nutrient.total', {
              nutrient: t(NUTRIENT_LABEL[line.nutrient]),
              amount: formatAmount(line.total),
              unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[line.nutrient]]),
            })}
          </span>
          {line.entriesWithout > 0 ? <span className="food__meta">{withoutText(line.entriesWithout)}</span> : null}
        </li>
      ))}
    </ul>
  );
}
