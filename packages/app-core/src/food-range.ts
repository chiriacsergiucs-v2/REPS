// The from/to range of the food analysis and the nutrition report: its views, its problems and how a read becomes a view,
// once for the web and the Expo app (ADR-041).
import { formatCivilDate, t, type MessageKey } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';

export type RangeProblem = 'invalid' | 'missing' | 'failed' | 'truncated';

export type RangeView<Out> =
  | { phase: 'idle'; problem?: RangeProblem }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'ready'; from: CivilDate; to: CivilDate; value: Out };

/** What a screen makes of the rows it read: nothing to show, an invalid range, or the result. */
export type RangeComposed<Out> = { kind: 'invalid' } | { kind: 'empty' } | { kind: 'ready'; value: Out };

export const RANGE_PROBLEM_KEY = {
  invalid: 'food.report.rangeInvalid',
  missing: 'food.report.rangeMissing',
  failed: 'food.report.loadFailed',
  truncated: 'state.truncatedPeriod',
} as const satisfies Record<RangeProblem, MessageKey>;

export const rangeText = (a: CivilDate, b: CivilDate): string =>
  t('food.report.range', { from: formatCivilDate(a, 'short'), to: formatCivilDate(b, 'short') });

/** Reads a checked range and gives the view of the answer. */
export async function readRange<Rows, Out>(
  from: CivilDate,
  to: CivilDate,
  options: {
    load: (from: CivilDate, to: CivilDate) => Promise<Result<Rows, { kind: string }>>;
    compose: (rows: Rows, from: CivilDate, to: CivilDate) => RangeComposed<Out>;
  },
): Promise<RangeView<Out>> {
  const rows = await options.load(from, to);
  if (!rows.ok) return { phase: 'idle', problem: rows.error.kind === 'truncated' ? 'truncated' : 'failed' };
  const composed = options.compose(rows.value, from, to);
  if (composed.kind === 'invalid') return { phase: 'idle', problem: 'invalid' };
  return composed.kind === 'empty'
    ? { phase: 'empty', from, to }
    : { phase: 'ready', from, to, value: composed.value };
}
