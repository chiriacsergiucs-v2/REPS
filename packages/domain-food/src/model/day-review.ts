// Day review (Task 233, F-039 day review; ADR-037 and its 2026-12-23 revision). The database read C-FO-67 compares the
// fingerprint stored on the mark with the fingerprint of the day's live entries and answers the mark only while they are
// equal. The reviewed state is derived from that answer alone: no flag kept on the device and no time of marking
// (nothing lapses by time). Pure: no I/O, no clock.
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

export type DayReview = { clientId: AccountId; journalDate: CivilDate; reviewedAt: Instant };

/** True only when the read answered a mark for this client and date; `null` is no mark, a lapsed one or no access. */
export const isDayReviewed = (
  review: DayReview | null,
  day: { clientId: AccountId; journalDate: CivilDate },
): boolean => review !== null && review.clientId === day.clientId && review.journalDate === day.journalDate;
