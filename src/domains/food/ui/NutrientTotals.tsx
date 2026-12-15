// Nutrient totals of SCR-011 (F-094; screens.md › SCR-011; D-483): per nutrient the total of the entered values and
// how many entries carry no value. A nutrient no entry has is not shown; a missing value is never counted as 0.
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { formatAmount, NUTRIENT_UNIT, type DayNutrients } from '../model/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, type FoodContext } from './shared.ts';

export function withoutText(count: number): string {
  return count === 1 ? t('food.nutrient.withoutOne') : t('food.nutrient.withoutMany', { n: String(count) });
}

export function NutrientTotals(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [day, setDay] = useState<DayNutrients | null>(null);
  useEffect(() => {
    let live = true;
    void data.getDayNutrients({ date, accountId }).then((result) => {
      if (live && result.ok) setDay(result.value);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey]);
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
