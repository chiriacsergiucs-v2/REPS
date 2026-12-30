// The session lists behind the exercise-progress widgets, once for the web and the Expo app
// (ADR-041).
import { estimateForSet, type WorkoutSession } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

/** The periods the progress widget offers, in weeks. */
export const PERIODS = [4, 8, 13, 26, 52] as const;

/** The exercises of a session in the order of their first set. */
export const exerciseIds = (session: WorkoutSession): Uuid[] => [
  ...new Set([...session.sets].sort((a, b) => a.position - b.position).map((set) => set.exerciseId)),
];

export const newestFirst = (sessions: readonly WorkoutSession[]): WorkoutSession[] =>
  [...sessions].sort(
    (a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt),
  );

/**
 * One point per session since `from`, oldest first: its best estimated one-rep max for the exercise. A session without
 * an estimate is a gap, not a zero.
 */
export function progressPoints(
  sessions: readonly WorkoutSession[],
  exerciseId: Uuid,
  from: CivilDate,
): { date: CivilDate; value: Decimal; unit: 'kg' | 'lb' }[] {
  return newestFirst(sessions)
    .reverse()
    .filter((s) => s.sessionDate >= from)
    .flatMap((s) => {
      const best = s.sets
        .filter((set) => set.exerciseId === exerciseId)
        .flatMap((set) => {
          const estimate = estimateForSet(set);
          return estimate ? [estimate] : [];
        })
        .sort((a, b) => Number(b.value) - Number(a.value))[0];
      return best ? [{ date: s.sessionDate, value: best.value, unit: best.unit }] : [];
    });
}
