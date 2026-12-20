// One mapping for every domain's failed reads (Task 790, Question 836). Kept apart from `backend.ts` so a test that
// replaces the door still maps refusals the way production does.
import type { Unconfirmed } from '@reps/shared/errors';
import type { ReadFault, SqlError, Truncated } from './backend.ts';

/**
 * A failed read as the value a domain returns: a database error is `Unconfirmed`, so no SQLSTATE reaches screen state
 * and a server fault never reads as a sign-out; a read cut at `MAX_ROWS` is `Unconfirmed` too, as it is not complete;
 * `Unauthenticated`, `Offline` and `Unconfirmed` pass through unchanged.
 */
export function readError<E extends ReadFault>(fault: E): Exclude<E, SqlError | Truncated> | Unconfirmed {
  return fault.kind === 'sql_error' || fault.kind === 'truncated'
    ? { kind: 'unconfirmed' }
    : (fault as Exclude<E, SqlError | Truncated>);
}
