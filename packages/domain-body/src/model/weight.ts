// The body-weight trend: the newest saved weight against the newest one saved at least a week earlier.
import type { Decimal } from '@reps/shared/decimal';
import type { Instant } from '@reps/shared/time';

export type BodyWeight = { weightKg: Decimal; recordedAt: Instant };

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** `weights` in any order. `previous` is the newest one saved at least a week before the latest; null while none is. */
export function weightTrend(
  weights: ReadonlyArray<BodyWeight>,
): { latest: BodyWeight; previous: BodyWeight | null } | null {
  const newest = [...weights].sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
  const latest = newest[0];
  if (!latest) return null;
  const limit = Date.parse(latest.recordedAt) - WEEK_MS;
  return { latest, previous: newest.find((w) => Date.parse(w.recordedAt) <= limit) ?? null };
}
