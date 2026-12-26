// Trend model (Task 132, PT-102; PF-024, F-125 Insights and long-term trend analysis). A moving average and the best
// and worst day over the day totals that `food_daily_series` returned: derived values over database totals, never
// recomputed totals (Question 788a). Owner answers (Questions 111 and 788): an exponential moving average with smoothing
// factor alpha = 2/(N+1) for a range of N days; best and worst day are the closest to and furthest from the daily target.
// The average is taken over the logged days only (a day without a value is never read as 0) and starts at the first of
// them. Arithmetic is exact (BigInt fraction), rounded once per point, half away from zero (D-408). Pure (EN-4).
import {
  addDecimals,
  compareDecimals,
  divideRounded,
  fromUnits,
  multiplyDecimals,
  toScaled,
  type Decimal,
} from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';

/** One logged day of the chosen measure; `target` is that day's target, null when none applies. */
export type TrendDay = { date: CivilDate; value: Decimal; target: Decimal | null };
export type TrendPoint = { date: CivilDate; value: Decimal; average: Decimal };
/** A day and its distance from its target (never negative). */
export type TargetDistance = { date: CivilDate; value: Decimal; target: Decimal; distance: Decimal };

export type Trend =
  /** No day of the range has a value: a value of its own, never 0. */
  | { kind: 'empty' }
  | {
      kind: 'trend';
      points: [TrendPoint, ...TrendPoint[]];
      /** Closest to the target; null when no day has one. A tie keeps the earliest date. */
      best: TargetDistance | null;
      /** Furthest from the target; null when no day has one. A tie keeps the earliest date. */
      worst: TargetDistance | null;
    };

/**
 * The trend of `days` (any order, one element per date) for a range of `rangeDays` days; the averages carry `places`
 * decimals.
 */
export function trendOf(days: ReadonlyArray<TrendDay>, rangeDays: number, places: number): Trend {
  const [first, ...rest] = [...days].sort((a, b) => a.date.localeCompare(b.date));
  if (first === undefined) return { kind: 'empty' };
  const n = BigInt(rangeDays);
  const scale = Math.max(...[first, ...rest].map((d) => toScaled(d.value).scale));
  const units = (value: Decimal): bigint => {
    const s = toScaled(value);
    return s.units * 10n ** BigInt(scale - s.scale);
  };

  // average = numerator / denominator, in units of 10^-scale: A' = (2x + (N-1)A) / (N+1).
  let numerator = units(first.value);
  let denominator = 1n;
  const point = (day: TrendDay): TrendPoint => ({
    date: day.date,
    value: day.value,
    average: divideRounded(fromUnits(numerator, scale), fromUnits(denominator, 0), places),
  });
  const points: [TrendPoint, ...TrendPoint[]] = [point(first)];
  for (const day of rest) {
    numerator = 2n * units(day.value) * denominator + (n - 1n) * numerator;
    denominator *= n + 1n;
    points.push(point(day));
  }

  let best: TargetDistance | null = null;
  let worst: TargetDistance | null = null;
  for (const day of [first, ...rest]) {
    if (day.target === null) continue;
    const entry: TargetDistance = {
      date: day.date,
      value: day.value,
      target: day.target,
      distance: distance(day.value, day.target),
    };
    if (best === null || compareDecimals(entry.distance, best.distance) < 0) best = entry;
    if (worst === null || compareDecimals(entry.distance, worst.distance) > 0) worst = entry;
  }
  return { kind: 'trend', points, best, worst };
}

/** |a − b|, exact. */
function distance(a: Decimal, b: Decimal): Decimal {
  const difference = addDecimals(a, multiplyDecimals(b, '-1' as Decimal));
  return compareDecimals(difference, '0' as Decimal) < 0 ? multiplyDecimals(difference, '-1' as Decimal) : difference;
}

export type SparklinePoint = { date: string; value: number; average: number };

/**
 * The two polylines of a sparkline (Task 133) as SVG `points`, placed by date so a gap in the log shows as distance.
 * One day, or one same value, sits in the middle; one point is written twice, so round caps draw it as a dot.
 */
export function sparklineLines(
  points: ReadonlyArray<SparklinePoint>,
  box: { width: number; height: number; pad: number },
): { value: string; average: string } {
  const { width, height, pad } = box;
  const days = points.map((p) => Date.parse(p.date));
  const values = points.flatMap((p) => [p.value, p.average]);
  const [firstDay, lastDay] = [Math.min(...days), Math.max(...days)];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const place = (v: number, from: number, to: number, size: number): number =>
    to === from ? size / 2 : pad + ((v - from) / (to - from)) * (size - 2 * pad);
  const line = (key: 'value' | 'average'): string => {
    const drawn = points
      .map((p, i) =>
        [
          place(days[i] ?? firstDay, firstDay, lastDay, width).toFixed(1),
          (height - place(p[key], low, high, height)).toFixed(1),
        ].join(','),
      )
      .join(' ');
    return points.length === 1 ? `${drawn} ${drawn}` : drawn;
  };
  return { value: line('value'), average: line('average') };
}
