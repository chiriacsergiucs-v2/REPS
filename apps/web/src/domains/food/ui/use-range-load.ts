// The range picker the food analysis and the nutrition report share (A3-13): the from/to state, the parse, the
// invalid / missing / failed / truncated problem table, the range text and the idle / loading / empty / ready views.
// The screen supplies how a read becomes its result (`compose`); the hook sends nothing itself.
import { useState } from 'react';
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { useFocusRefusal } from '../../../ui-kit/index.ts';

export type RangeProblem = 'invalid' | 'missing' | 'failed' | 'truncated';

export type RangeView<Out> =
  | { phase: 'idle'; problem?: RangeProblem }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'ready'; from: CivilDate; to: CivilDate; value: Out };

/** What a screen makes of the rows it read: nothing to show, an invalid range, or the result. */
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
  initialFrom: string;
  initialTo: string;
  load: (from: CivilDate, to: CivilDate) => Promise<Result<Rows, { kind: string }>>;
  compose: (rows: Rows, from: CivilDate, to: CivilDate) => RangeComposed<Out>;
}) {
  const [from, setFrom] = useState<string>(options.initialFrom);
  const [to, setTo] = useState<string>(options.initialTo);
  const [view, setView] = useState<RangeView<Out>>({ phase: 'idle' });
  const [box, refused] = useFocusRefusal<HTMLElement>();

  const show = async (): Promise<void> => {
    const a = parseCivilDate(from);
    const b = parseCivilDate(to);
    if (!a.ok || !b.ok) {
      setView({ phase: 'idle', problem: 'missing' });
      return refused();
    }
    if (a.value > b.value) {
      setView({ phase: 'idle', problem: 'invalid' });
      return refused();
    }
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

  // A problem with a date is said on its field; a failed read has no field.
  const problem = view.phase === 'idle' ? view.problem : undefined;
  const fromError = problem === 'missing' && !parseCivilDate(from).ok ? t('food.dateNeeded') : null;
  const toError =
    problem === 'missing' && !parseCivilDate(to).ok
      ? t('food.dateNeeded')
      : problem === 'invalid'
        ? t(PROBLEM_KEY.invalid)
        : null;
  const problemKey = problem === 'failed' || problem === 'truncated' ? PROBLEM_KEY[problem] : null;
  return { box, from, setFrom, to, setTo, view, show, problemKey, fromError, toError };
}
