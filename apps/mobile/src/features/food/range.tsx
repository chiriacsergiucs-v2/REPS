// The range picker the nutrient analysis and the nutrition report share (the web's `use-range-load.ts`): from and to, the
// invalid / missing / failed / truncated problems, and the idle / loading / empty / ready views. The screen supplies how
// the rows become its result (`compose`); nothing is read until the person asks.
import { RANGE_PROBLEM_KEY, rangeText, readRange, type RangeComposed, type RangeView } from '@reps/app-core/food-range';
import { t, type MessageKey } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, StatusBanner, useAnnounce } from '@reps/ui-native';
import { useState } from 'react';
import { DateField } from '../DateField.tsx';

export { rangeText, type RangeComposed };

export function useRangeLoad<Rows, Out>(options: {
  initialFrom: CivilDate;
  initialTo: CivilDate;
  load: (from: CivilDate, to: CivilDate) => Promise<Result<Rows, { kind: string }>>;
  compose: (rows: Rows, from: CivilDate, to: CivilDate) => RangeComposed<Out>;
}) {
  const [from, setFrom] = useState<string>(options.initialFrom);
  const [to, setTo] = useState<string>(options.initialTo);
  const [view, setView] = useState<RangeView<Out>>({ phase: 'idle' });

  const show = async (): Promise<void> => {
    const a = parseCivilDate(from);
    const b = parseCivilDate(to);
    if (!a.ok || !b.ok) return setView({ phase: 'idle', problem: 'missing' });
    if (a.value > b.value) return setView({ phase: 'idle', problem: 'invalid' });
    setView({ phase: 'loading' });
    setView(await readRange(a.value, b.value, options));
  };

  // The result appears below the button that asked for it.
  useAnnounce(view.phase === 'ready' ? rangeText(view.from, view.to) : null);

  const problemKey = view.phase === 'idle' && view.problem ? RANGE_PROBLEM_KEY[view.problem] : null;
  return { from, setFrom, to, setTo, view, show, problemKey };
}

/** The two date fields, the problem line and the show button. */
export function RangeControls(props: { range: RangeFields; today: CivilDate; showLabel: string }) {
  const { range, today, showLabel } = props;
  return (
    <>
      <DateField label={t('food.report.from')} value={range.from} onChange={range.setFrom} initial={today} />
      <DateField label={t('food.report.to')} value={range.to} onChange={range.setTo} initial={today} />
      {range.problemKey ? <StatusBanner tone="error" message={t(range.problemKey)} /> : null}
      <Button label={showLabel} disabled={range.view.phase === 'loading'} onPress={() => void range.show()} />
    </>
  );
}

type RangeFields = {
  from: string;
  to: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
  problemKey: MessageKey | null;
  view: { phase: string };
  show: () => Promise<void>;
};
