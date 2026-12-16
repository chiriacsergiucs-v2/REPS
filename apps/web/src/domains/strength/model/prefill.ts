// C-ST-11 selectResumeSet (BR-016, D-312, D-313, D-350): (a) the previous saved set of the exercise in this draft,
// else (b) the server's highest-order set of the exercise in the most recent confirmed session, else (c) empty. A
// prefill is never stored by itself (BR-017); the lb unit and value are kept unconverted (AC-F018-04, D-310).
import type { Uuid } from '../../../shared/ids.ts';
import type { ResumePrefill, ResumeSource, WorkoutDraft } from './types.ts';

export function selectResumeSet(
  exerciseId: Uuid,
  draft: Pick<WorkoutDraft, 'sets'>,
  previous: ResumeSource | null,
): ResumePrefill {
  const own = draft.sets.filter((s) => s.exerciseId === exerciseId).at(-1);
  if (own) return { loadValue: own.loadValue, loadUnit: own.loadUnit, reps: own.reps, from: { kind: 'this_session' } };
  if (previous) {
    return {
      loadValue: previous.loadValue,
      loadUnit: previous.loadUnit,
      reps: previous.reps,
      from: { kind: 'previous_session', sessionDate: previous.sessionDate },
    };
  }
  return null;
}
