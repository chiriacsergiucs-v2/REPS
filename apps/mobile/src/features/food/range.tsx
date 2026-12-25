// The range picker the nutrient analysis and the nutrition report share (the web's `use-range-load.ts`): from and to, the
// invalid / missing / failed / truncated problems, and the idle / loading / empty / ready views. The screen supplies how
// the rows become its result (`compose`); nothing is read until the person asks.
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, StatusBanner, useAnnounce } from '@reps/ui-native';
import { useState } from 'react';
import { DateField } from '../DateField.tsx';

type RangeProblem = 'invalid' | 'missing' | 'failed' | 'truncated';

type RangeView<Out> =
  | { phase: 'idle'; problem?: RangeProblem }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'ready'; from: CivilDate; to: CivilDate; value: Out };

export type RangeComposed<Out> = { kind: 'invalid' } | { kind: 'empty' } | { kind: 'ready'; value: Out };

const PROBLEM_KEY = {
  invalid: 'food.report.rangeInvalid',
  missing: 'food.report.rangeMissing',
  failed: 'food.report.loadFailed',
  truncated: 'state.truncatedPeriod',
} as const satisfies Record<RangeProblem, MessageKey>;

export const rangeText = (a: CivilDate, b: CivilDate): string =>
  t('food.report.range', { from: formatCivilDate(a, 'short'), to: formatCivilDate(b, 'short') });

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
    const rows = await options.load(a.value, b.value);
    if (!rows.ok) return setView({ phase: 'idle', problem: rows.error.kind === 'truncated' ? 'truncated' : 'failed' });
    const composed = options.compose(rows.value, a.value, b.value);
    if (composed.kind === 'invalid') return setView({ phase: 'idle', problem: 'invalid' });
    setView(
      composed.kind === 'empty'
        ? { phase: 'empty', from: a.value, to: b.value }
        : { phase: 'ready', from: a.value, to: b.value, value: composed.value },
    );
  };

  // The result appears below the button that asked for it.
  useAnnounce(view.phase === 'ready' ? rangeText(view.from, view.to) : null);

  const problemKey = view.phase === 'idle' && view.problem ? PROBLEM_KEY[view.problem] : null;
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
