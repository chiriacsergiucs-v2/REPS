// C-ST-29 exerciseProgress (F-097; ADR-029, D-496, D-500; BR-015, BR-042): one point per confirmed session that holds a
// counted set of the exercise, at the heaviest counted set of that session, oldest first. Counted sets are those of
// not deleted sessions that are not excluded from comparison (D-346) and have a load above 0. Loads are compared in
// kilograms by exact conversion; the stored value and unit are returned unchanged. A tie inside a session keeps the
// earlier set. Pure, computed on read, never stored; the caller passes only the client's own sessions (D-500).
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { convertLoad } from './load.ts';
import type { ProgressPoint, WorkoutSession } from './types.ts';

const ZERO = '0' as Decimal;

export function exerciseProgress(input: {
  exerciseId: Uuid;
  sessions: ReadonlyArray<WorkoutSession>;
}): ProgressPoint[] {
  const points: ProgressPoint[] = [];
  const ordered = input.sessions
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.confirmedAt.localeCompare(b.confirmedAt));
  for (const session of ordered) {
    let best: ProgressPoint | null = null;
    let bestKg: Decimal | null = null;
    const sets = session.sets
      .filter(
        (set) =>
          set.exerciseId === input.exerciseId &&
          !set.excludedFromComparison &&
          compareDecimals(set.loadValue, ZERO) > 0,
      )
      .sort((a, b) => a.position - b.position);
    for (const set of sets) {
      const load = convertLoad(set.loadValue, set.loadUnit, 'kg');
      if (bestKg === null || compareDecimals(load, bestKg) > 0) {
        bestKg = load;
        best = {
          sessionId: session.id,
          sessionDate: session.sessionDate,
          setId: set.id,
          loadValue: set.loadValue,
          loadUnit: set.loadUnit,
        };
      }
    }
    if (best) points.push(best);
  }
  return points;
}
