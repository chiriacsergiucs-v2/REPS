// The reviewed mark of a food day (Task 234, F-039; ADR-037), once for the web and the Expo app (ADR-041): the read and
// the command of the client's checkbox. Its own entry, so a build without F-039 does not carry it. The app passes in the
// retry-safe command runner: this package takes @reps/backend by type only.
import type { pendingKey, runWithPending } from '@reps/backend';
import { isDayReviewed, type FoodDayReviews } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

export type DayReviewRead = { kind: 'ready'; marked: boolean } | { kind: 'error' } | null;

/**
 * Reads the day's mark. `onRead` gets the change to the shown answer: a mark that cannot be read is not shown (offline the
 * day's own state says why), and a failed re-read keeps what is already shown. The returned function drops the answer.
 */
export function loadDayReview(
  reviews: Pick<FoodDayReviews, 'getDayReview'>,
  accountId: AccountId,
  date: CivilDate,
  onRead: (next: (shown: DayReviewRead) => DayReviewRead) => void,
): () => void {
  let live = true;
  void reviews.getDayReview({ clientId: accountId, date }).then((found) => {
    if (!live) return;
    if (found.ok) {
      const marked = isDayReviewed(found.value, { clientId: accountId, journalDate: date });
      onRead(() => ({ kind: 'ready', marked }));
    } else {
      const failed: DayReviewRead = found.error.kind === 'offline' ? null : { kind: 'error' };
      onRead((shown) => (shown?.kind === 'ready' ? shown : failed));
    }
  });
  return () => {
    live = false;
  };
}

/** Sets or clears the mark. One key for both directions: the other intent gets a new id, a retry keeps it (ADR-010). */
export function markDayReviewed(
  pending: { pendingKey: typeof pendingKey; runWithPending: typeof runWithPending },
  reviews: Pick<FoodDayReviews, 'setDayReviewed' | 'clearDayReview'>,
  accountId: AccountId,
  date: CivilDate,
  reviewed: boolean,
) {
  return pending.runWithPending(
    pending.pendingKey(accountId, 'food_day_review', date),
    { date, reviewed },
    (operationId) =>
      reviewed
        ? reviews.setDayReviewed({ date }, { operationId, accountId })
        : reviews.clearDayReview({ date }, { operationId, accountId }),
  );
}
