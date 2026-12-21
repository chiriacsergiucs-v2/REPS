// One mapping for every domain's failed reads (Task 790, Question 836). Kept apart from `backend.ts` so a test that
// replaces the door still maps refusals the way production does.
import type { Unconfirmed } from '@reps/shared/errors';
import type { ReadFault, SqlError } from './backend.ts';

/** What a domain's read answers with when it fails: `readError` of any `ReadFault`. */
export type ReadError = Exclude<ReadFault, SqlError> | Unconfirmed;

/**
 * A failed read as the value a domain returns: a database error is `Unconfirmed`, so no SQLSTATE reaches screen state
 * and a server fault never reads as a sign-out. `Unauthenticated`, `Offline`, `Unconfirmed` and `Truncated` (a read
 * cut at `MAX_ROWS`, shown with its own message, Task 783) pass through unchanged.
 */
export function readError<E extends ReadFault>(fault: E): Exclude<E, SqlError> | Unconfirmed {
  return fault.kind === 'sql_error' ? { kind: 'unconfirmed' } : (fault as Exclude<E, SqlError>);
}
