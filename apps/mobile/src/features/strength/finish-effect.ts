// What a screen does with an answered finish (SM-3), shared by the active workout and the workouts list: the draft to
// show, the message to say and where to go.
import type { FinishOutcome, WorkoutDraft } from '@reps/domain-strength';
import type { MessageKey } from '@reps/i18n';

export type FinishEffect = { draft?: WorkoutDraft; messageKey?: MessageKey; next?: 'done' | 'signIn' };

export function finishEffect(outcome: FinishOutcome): FinishEffect {
  switch (outcome.kind) {
    case 'finished':
    case 'already_confirmed':
    case 'superseded':
      return { next: 'done' };
    case 'offline':
      return { messageKey: 'active.offlineFinish' };
    case 'unconfirmed':
      return { draft: outcome.draft, messageKey: 'active.unconfirmed' };
    case 'unauthenticated':
      // SM-3 row 18 (D-486): the draft stays frozen with its operation id; the person signs in again.
      return { draft: outcome.draft, next: 'signIn' };
    case 'rejected':
      return {
        draft: outcome.draft,
        messageKey: outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected',
      };
    case 'storage_unavailable':
      return { messageKey: 'active.storageFailed' };
  }
}

/** A draft whose finish may already have been sent: it must not change until the server answers (D-426, BR-019). */
export const isFrozen = (draft: WorkoutDraft): boolean =>
  draft.status === 'unconfirmed' || draft.finishOperationId !== null;
