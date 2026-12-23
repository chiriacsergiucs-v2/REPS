// Target progress of SCR-011 (F-095; screens.md › SCR-011; D-484): for each nutrient and for water the day's logged
// amount against the target that applies to the date (a weekday target wins over an every-day target). Water comes from
// the water entries (F-091). Amounts only: no recommendation. Passed to the day as a slot when F-095 is enabled.
import { useEffect, useState, type ReactElement } from 'react';
import { LOCALE, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { formatAmount, resolveTarget, TARGET_NUTRIENTS } from '@reps/domain-food/model';
import { readFailureText } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL, type FoodContext } from './shared.ts';

const mlFormat = new Intl.NumberFormat(LOCALE);

export function TargetProgress(props: FoodContext & { date: CivilDate; reloadKey: number }): ReactElement | null {
  const { data, accountId, date, reloadKey } = props;
  const [stored, setStored] = useState<{
    key: string;
    targets: Awaited<ReturnType<typeof data.getNutrientTargets>>;
    nutrients: Awaited<ReturnType<typeof data.getDayNutrients>>;
    water: Awaited<ReturnType<typeof data.getWaterDay>>;
  } | null>(null);
  const key = `${accountId}:${date}`;
  useEffect(() => {
    let live = true;
    void Promise.all([
      data.getNutrientTargets({ accountId }),
      data.getDayNutrients({ date, accountId }),
      data.getWaterDay({ date, accountId }),
    ]).then(([targets, nutrients, water]) => {
      if (live) setStored({ key, targets, nutrients, water });
    });
    return () => {
      live = false;
    };
  }, [data, key, accountId, date, reloadKey]);
  const view = stored?.key === key ? stored : null;
  if (!view) return null;
  // QG-15: a failed read is shown as failed, never as 0 ml, as "not entered" or as no targets.
  if (!view.targets.ok) {
    return <TargetList lines={[`${t('food.targets.title')}: ${failedText(view.targets.error)}`]} />;
  }
  const targets = view.targets.value;
  const lines = TARGET_NUTRIENTS.flatMap((nutrient) => {
    const target = resolveTarget({ targets, nutrient, date });
    if (!target) return [];
    const read = nutrient === 'water' ? view.water : view.nutrients;
    if (!read.ok) return [`${t(NUTRIENT_LABEL[nutrient])}: ${failedText(read.error)}`];
    const line = view.nutrients.ok ? view.nutrients.value.lines.find((l) => l.nutrient === nutrient) : undefined;
    // BR-008: a nutrient no entry carries is unknown, never 0 (water is its own log and has a real zero).
    const entered = nutrient === 'water' || (line?.entriesWithValue ?? 0) > 0;
    const logged =
      nutrient === 'water'
        ? mlFormat.format(view.water.ok ? view.water.value.totalMl : 0)
        : formatAmount(line?.total ?? ('0' as never));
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
  return <TargetList lines={lines} />;
}

function failedText(error: { readonly kind: string }): string {
  return error.kind === 'offline' ? t('error.offlineAction') : readFailureText(error);
}

function TargetList({ lines }: { lines: string[] }): ReactElement {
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
