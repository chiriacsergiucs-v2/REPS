// Target progress of SCR-011 (F-095; screens.md › SCR-011; D-484): for each nutrient and for water the day's logged
// amount against the target that applies to the date (a weekday target wins over an every-day target). Water comes from
// the water entries (F-091). Amounts only: no recommendation. Passed to the day as a slot when F-095 is enabled.
import { useEffect, useState, type ReactElement } from 'react';
import { LOCALE, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import {
  formatAmount,
  resolveTarget,
  TARGET_NUTRIENTS,
  type DayNutrients,
  type NutrientTarget,
} from '@reps/domain-food/model';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, type FoodContext } from './shared.ts';

const mlFormat = new Intl.NumberFormat(LOCALE);

export function TargetProgress(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [targets, setTargets] = useState<NutrientTarget[]>([]);
  const [nutrients, setNutrients] = useState<DayNutrients | null>(null);
  const [waterMl, setWaterMl] = useState(0);
  useEffect(() => {
    let live = true;
    void Promise.all([
      data.getNutrientTargets({ accountId }),
      data.getDayNutrients({ date, accountId }),
      data.getWaterDay({ date, accountId }),
    ]).then(([found, day, water]) => {
      if (!live) return;
      if (found.ok) setTargets(found.value);
      if (day.ok) setNutrients(day.value);
      if (water.ok) setWaterMl(water.value.totalMl);
    });
    return () => {
      live = false;
    };
  }, [data, accountId, date, reloadKey]);
  const lines = TARGET_NUTRIENTS.flatMap((nutrient) => {
    const target = resolveTarget({ targets, nutrient, date });
    if (!target) return [];
    const line = nutrients?.lines.find((l) => l.nutrient === nutrient);
    // BR-008: a nutrient no entry carries is unknown, never 0 (water is its own log and has a real zero).
    const entered = nutrient === 'water' || (line?.entriesWithValue ?? 0) > 0;
    const logged = nutrient === 'water' ? mlFormat.format(waterMl) : formatAmount(line?.total ?? ('0' as never));
    return [
      t(entered ? 'food.progress.target' : 'food.progress.targetNone', {
        nutrient: t(NUTRIENT_LABEL[nutrient]),
        logged,
        target: nutrient === 'water' ? mlFormat.format(Number(target.amount)) : formatAmount(target.amount),
        unit: t(AMOUNT_UNIT_KEY[target.unit]),
      }),
    ];
  });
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
