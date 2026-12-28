// The session lists behind the personal-records and exercise-progress widgets, once for the web and the Expo app
// (ADR-041).
import { estimateForSet, exerciseRecords, type ExerciseRecords, type WorkoutSession } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok, type Result } from '@reps/shared/result';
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

export type RecordRow = { id: Uuid; best: NonNullable<ExerciseRecords['heaviest']> };

/** How many of the newest sessions are read to find the exercises trained last. */
const RECENT_SESSIONS = 20;

/**
 * The heaviest load of the `count` most recently trained exercises that have one. Reads the newest sessions, then each
 * of those exercises; the whole history is read only when the newest sessions do not give enough rows.
 */
export async function readRecentRecords<E>(
  data: {
    listSessions(from: null, to: null, limit?: number): Promise<Result<WorkoutSession[], E>>;
    listExerciseSessions(exerciseId: Uuid): Promise<Result<WorkoutSession[], E>>;
  },
  count: number,
): Promise<Result<RecordRow[], E>> {
  const recent = await data.listSessions(null, null, RECENT_SESSIONS);
  if (!recent.ok) return recent;
  const rows: RecordRow[] = [];
  const seen = new Set<Uuid>();
  const add = (id: Uuid, sessions: readonly WorkoutSession[]) => {
    const best = exerciseRecords({ exerciseId: id, sessions }).heaviest;
    if (best) rows.push({ id, best });
  };
  const ids = [...new Set(newestFirst(recent.value).flatMap(exerciseIds))];
  // Each batch asks for as many exercises as rows are still missing, so no more are read than one by one.
  for (let next = 0; next < ids.length && rows.length < count;) {
    const batch = ids.slice(next, next + count - rows.length);
    next += batch.length;
    const reads = await Promise.all(batch.map(async (id) => ({ id, own: await data.listExerciseSessions(id) })));
    for (const { id, own } of reads) {
      if (!own.ok) return own;
      seen.add(id);
      add(id, own.value);
    }
  }
  if (rows.length === count || recent.value.length < RECENT_SESSIONS) return ok(rows);
  const all = await data.listSessions(null, null);
  if (!all.ok) return all;
  for (const id of new Set(newestFirst(all.value).flatMap(exerciseIds))) {
    if (rows.length === count) break;
    if (!seen.has(id)) add(id, all.value);
  }
  return ok(rows);
}
