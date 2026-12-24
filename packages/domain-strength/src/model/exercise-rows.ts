// The set list of one exercise's history (SCR-060), shared by the web and the phone. Pure.
import type { Uuid } from '@reps/shared/ids';
import type { PerformedSet, WorkoutSession } from './types.ts';

export type ExerciseRow = { session: WorkoutSession; set: PerformedSet };

/** The confirmed sets of one exercise, newest session first and, within a session, in set order. */
export function exerciseRows(sessions: ReadonlyArray<WorkoutSession>, exerciseId: Uuid): ExerciseRow[] {
  return [...sessions]
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt))
    .flatMap((session) =>
      session.sets
        .filter((set) => set.exerciseId === exerciseId)
        .sort((a, b) => a.position - b.position)
        .map((set) => ({ session, set })),
    );
}
