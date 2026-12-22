// C-ST-34 preview (Task 245, F-054): what moving the chosen sets to another exercise changes, computed from the sets
// the client already read, before anything is stored. The command changes only the exercise reference and each changed
// session's revision (Task 244), so the preview is the chosen sets themselves, unchanged, plus the sessions they sit in.
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { PerformedSet, WorkoutSession } from './types.ts';

export type ReassignRow = { session: WorkoutSession; set: PerformedSet };
export type ReassignPreview = {
  /** The chosen sets that change exercise, newest session first. */
  moving: ReassignRow[];
  /** Chosen sets already on the target: the command leaves them as they are and does not count them. */
  alreadyOnTarget: number;
  /** The sessions with at least one moving set, newest first (the ones whose revision rises). */
  sessions: { id: Uuid; sessionDate: CivilDate }[];
};

/** The sets of one exercise the person can move, newest session first and, within a session, in set order. */
export function exerciseSetRows(sessions: ReadonlyArray<WorkoutSession>, exerciseId: Uuid): ReassignRow[] {
  return sessions
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => b.sessionDate.localeCompare(a.sessionDate))
    .flatMap((session) =>
      session.sets
        .filter((set) => set.exerciseId === exerciseId)
        .sort((a, b) => a.position - b.position)
        .map((set) => ({ session, set })),
    );
}

export function previewReassign(input: {
  sessions: ReadonlyArray<WorkoutSession>;
  setIds: ReadonlySet<Uuid>;
  targetExerciseId: Uuid;
}): ReassignPreview {
  const rows: ReassignRow[] = input.sessions
    .filter((s) => s.deletedAt === null)
    .flatMap((session) => session.sets.filter((set) => input.setIds.has(set.id)).map((set) => ({ session, set })));
  const ordered = rows.sort(
    (a, b) => b.session.sessionDate.localeCompare(a.session.sessionDate) || a.set.position - b.set.position,
  );
  const moving = ordered.filter((r) => r.set.exerciseId !== input.targetExerciseId);
  const seen = new Set<Uuid>();
  const sessions: { id: Uuid; sessionDate: CivilDate }[] = [];
  for (const { session } of moving) {
    if (seen.has(session.id)) continue;
    seen.add(session.id);
    sessions.push({ id: session.id, sessionDate: session.sessionDate });
  }
  return { moving, alreadyOnTarget: ordered.length - moving.length, sessions };
}
