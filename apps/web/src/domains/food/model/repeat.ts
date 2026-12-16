// Repeat dates (Task 80, PT-005; BR-049, owner answer to Question 94 and D-513): the device side of C-FO-34. The person
// picks 1 to 7 destination dates, on any dates, not counting the source entry's own day; the list is shown before the
// Confirm that saves. The device stops an eighth pick (the dialog cannot pick beyond the limit) and the database
// refuses more than 7 again (`too_many`), never cutting the list (QG-15). A date listed twice is refused, as the
// database does (`duplicate`). Pure: imports only the kernel (EN-4).
import type { CivilDate } from '../../../shared/time.ts';
import { err, ok, type Result } from '../../../shared/result.ts';

/** BR-049: at most 7 destination dates in one repeat. */
export const REPEAT_MAX_DATES = 7;

export type RepeatDateProblem = 'source_day' | 'duplicate' | 'too_many';

/** The list with `date` added in date order, or why it cannot be added. */
export function addRepeatDate(
  dates: readonly CivilDate[],
  sourceDate: CivilDate,
  date: CivilDate,
): Result<CivilDate[], RepeatDateProblem> {
  if (date === sourceDate) return err('source_day');
  if (dates.includes(date)) return err('duplicate');
  if (dates.length >= REPEAT_MAX_DATES) return err('too_many');
  return ok([...dates, date].sort());
}
