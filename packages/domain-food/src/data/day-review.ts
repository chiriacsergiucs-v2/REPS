// Day review adapter (Task 233, F-039 day review; ADR-037; C-FO-66 `food_set_day_reviewed`, C-FO-67
// `food_get_day_review`, C-FO-103 `food_clear_day_review`). The database decides who may read the mark (ADR-009): both paths call only the read function,
// which runs under row-level security, and the trainer object holds no way to set a mark (BR-046). A set answer is the
// result of that operation id, not the state now (a replay returns the first result, ADR-010), so a screen reads again.
// Kept apart from `FoodData` and `FoodTrainerReads` so the existing screens and their fakes are unchanged (EN-3).
import {
  callFunction,
  readError,
  retryCommand,
  type CommandError,
  type CommandName,
  type RunOptions,
} from '@reps/backend';
import type { Invalid } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import type { DayReview } from '../model/day-review.ts';
import type { CommandOptions, ReadError } from './index.ts';

const SET: CommandName = 'food_set_day_reviewed';
const CLEAR: CommandName = 'food_clear_day_review';

export type DayReviewReadError = ReadError | Invalid<'clientId' | 'journalDate'>;
type ReadInput = { clientId: AccountId; date: CivilDate };
type Read = (input: ReadInput) => Promise<Result<DayReview | null, DayReviewReadError>>;

export interface FoodDayReviews {
  /** C-FO-67: the caller's own mark of the day; `null` when there is none or the day changed since. */
  getDayReview: Read;
  /**
   * C-FO-66: marks the caller's own day; the account is the session's, never an input. The server takes the day's
   * fingerprint when the command arrives, so an unconfirmed mark is not kept for the launch resend: sent later, it would
   * mark entries the person has not reviewed. A retry passes the same operation id.
   */
  setDayReviewed(
    input: { date: CivilDate },
    opts: CommandOptions,
  ): Promise<Result<DayReview, CommandError<Invalid<'journalDate'>>>>;
  /** C-FO-103: removes the caller's own mark of the day; ok also when there is none. Never kept for the launch resend. */
  clearDayReview(
    input: { date: CivilDate },
    opts: CommandOptions,
  ): Promise<Result<unknown, CommandError<Invalid<'journalDate'>>>>;
}

export interface FoodTrainerDayReviews {
  /** C-FO-67 for a client: `null` also when the trainer has no active nutrition grant for the date. */
  getClientDayReview: Read;
}

type Reply =
  | { ok: true; value: DayReview | null }
  | { ok: false; error: { kind: 'unauthenticated' } | Invalid<'clientId' | 'journalDate'> };

/** timestamptz arrives as "…+00:00"; the app holds UTC ISO instants (ADR-013). */
const toReview = (review: DayReview): DayReview => ({
  ...review,
  reviewedAt: new Date(review.reviewedAt).toISOString() as Instant,
});

const read: Read = async ({ clientId, date }) => {
  const outcome = await callFunction('food_get_day_review', { p_client_id: clientId, p_journal_date: date });
  if (outcome.kind !== 'answer') return err(readError(outcome));
  const body = outcome.body as Reply;
  if (!body.ok) return err(body.error);
  return ok(body.value === null ? null : toReview(body.value));
};

export const foodDayReviews: FoodDayReviews = {
  getDayReview: read,
  async setDayReviewed({ date }, opts: RunOptions) {
    const input = { p_journal_date: date };
    const done = await retryCommand<DayReview, Invalid<'journalDate'>>(SET, input, opts.operationId, opts.send);
    return done.ok ? ok(toReview(done.value)) : done;
  },
  clearDayReview({ date }, opts: RunOptions) {
    const input = { p_journal_date: date };
    return retryCommand<unknown, Invalid<'journalDate'>>(CLEAR, input, opts.operationId, opts.send);
  },
};

export const foodTrainerDayReviews: FoodTrainerDayReviews = { getClientDayReview: read };
