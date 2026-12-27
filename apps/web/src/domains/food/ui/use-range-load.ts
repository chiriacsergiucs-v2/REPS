// The range picker the food analysis and the nutrition report share (A3-13): the from/to state, the parse, the
// invalid / missing / failed / truncated problem table, the range text and the idle / loading / empty / ready views.
// The screen supplies how a read becomes its result (`compose`); the hook sends nothing itself.
import { useState } from 'react';
import { RANGE_PROBLEM_KEY, rangeText, readRange, type RangeComposed, type RangeView } from '@reps/app-core/food-range';
import { t } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { useFocusRefusal } from '../../../ui-kit/index.ts';

export { rangeText, type RangeComposed };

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
    setView(await readRange(a.value, b.value, options));
  };

  // A problem with a date is said on its field; a failed read has no field.
  const problem = view.phase === 'idle' ? view.problem : undefined;
  const fromError = problem === 'missing' && !parseCivilDate(from).ok ? t('food.dateNeeded') : null;
  const toError =
    problem === 'missing' && !parseCivilDate(to).ok
      ? t('food.dateNeeded')
      : problem === 'invalid'
        ? t(RANGE_PROBLEM_KEY.invalid)
        : null;
  const problemKey = problem === 'failed' || problem === 'truncated' ? RANGE_PROBLEM_KEY[problem] : null;
  return { box, from, setFrom, to, setTo, view, show, problemKey, fromError, toError };
}
