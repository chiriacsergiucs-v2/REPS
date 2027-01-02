// What the web and the Expo question about a finished workout's changes share (F-058, Task 340): what can be kept, the
// text of each change and the message of a refusal. Each app sends the command and draws the dialog.
import type { CommandError } from '@reps/backend';
import {
  applyRoutineChanges,
  backendRoutineServer,
  routineChanges,
  type KeepRoutineError,
  type Routine,
  type RoutineChange,
  type RoutineLineInput,
  type WorkoutDraft,
} from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tRoutineKeep } from '@reps/i18n/routine-keep';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { baseCommandMessage, repsRange } from './strength.ts';

export type KeepOffer = { routine: Routine; sessionId: Uuid; changes: RoutineChange[] };

/** Null: nothing to ask (the routine is gone or unchanged, or it could not be read; the workout is saved either way). */
export async function keepOffer(draft: WorkoutDraft, sessionId: Uuid): Promise<KeepOffer | null> {
  const found = await backendRoutineServer.listRoutines();
  const routine = found.ok ? found.value.find((r) => r.id === draft.routine?.id) : undefined;
  if (!routine) return null;
  const changes = routineChanges(routine, draft.sets);
  return changes.length > 0 ? { routine, sessionId, changes } : null;
}

/** The database refuses anyone but the author; this only decides what the dialog offers. */
export const canKeepChanges = (routine: Routine, accountId: AccountId): boolean => routine.authorId === accountId;

export const changeKey = (change: RoutineChange): string =>
  change.kind === 'order'
    ? change.kind
    : `${change.kind}:${change.kind === 'add' ? change.line.exerciseId : change.exerciseId}`;

export function changeText(change: RoutineChange): string {
  switch (change.kind) {
    case 'sets':
      return tRoutineKeep('keep.sets', {
        exercise: change.exerciseName,
        from: String(change.from),
        to: String(change.to),
      });
    case 'remove':
      return tRoutineKeep('keep.remove', { exercise: change.exerciseName });
    case 'order':
      return tRoutineKeep('keep.order', { exercises: change.exerciseNames.join(', ') });
    case 'add':
      return tRoutineKeep('keep.add', {
        exercise: change.exerciseName,
        sets: String(change.line.targetSets),
        reps: repsRange(change.line),
      });
  }
}

/** The lines to send for the ticked changes, or the text that says why there is nothing to send. */
export function chosenLines(offer: KeepOffer, ticked: ReadonlySet<string>): Result<RoutineLineInput[], string> {
  const chosen = offer.changes.filter((change) => ticked.has(changeKey(change)));
  if (chosen.length === 0) return err(tRoutineKeep('keep.nothingChosen'));
  const lines = applyRoutineChanges(offer.routine, chosen);
  return lines.length > 0 ? ok(lines) : err(tRoutineKeep('keep.noLines'));
}

/** `final`: the same send cannot succeed any more, so the dialog only closes. */
export function keepProblem(error: CommandError<KeepRoutineError>): { text: string; final: boolean } {
  if (error.kind === 'stale_revision' || error.kind === 'not_found') {
    return { text: tRoutineKeep('keep.stale'), final: true };
  }
  if (error.kind === 'denied') return { text: tRoutineKeep('keep.denied'), final: true };
  if (error.kind === 'unconfirmed') return { text: tRoutineKeep('keep.unconfirmed'), final: false };
  return { text: t(baseCommandMessage(error) ?? 'error.generic'), final: false };
}
