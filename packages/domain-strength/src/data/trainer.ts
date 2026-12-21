// strength reads of the trainer views (C-ST-12 with `clientId`, C-ST-13; WP-059). Invoker functions: row-level security
// decides every row through private.can_read (ADR-009, BR-023), so a read the trainer may not make answers like a
// missing id (D-424): an empty list or `not_found`. No aggregate is read (BR-025). Kept apart from `StrengthServer`
// so the owner's screens and their fakes are unchanged; the find-it harness passes an in-memory implementation.
import { callFunction, readError } from '@reps/backend';
import type { NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { WorkoutSession } from '../model/types.ts';
import { toSession, type ReadError } from './server.ts';

export interface StrengthTrainerReads {
  /**
   * C-ST-12 for a trainer: the client's sessions the caller may read now, newest first (D-350); empty when none. `to`
   * keeps the sessions on or before that civil date; `limit` keeps only the newest that many (Task 782,
   * `strength_list_client_sessions` with `p_limit`). Left out, every readable session is read.
   */
  listClientSessions(
    clientId: AccountId,
    options?: { to?: CivilDate; limit?: number },
  ): Promise<Result<WorkoutSession[], ReadError>>;
  /**
   * For each exercise of the session, the previous readable session that holds a comparable set of it, carrying only
   * those sets (`strength_client_previous_sessions`, Task 782): the input of selectComparisonSets without the whole
   * history. [] when the session is not readable (D-424).
   */
  listPreviousSessions(sessionId: Uuid): Promise<Result<WorkoutSession[], ReadError>>;
  /** C-ST-13 for a trainer: `not_found` when absent, deleted or not readable now (indistinguishable, D-424). */
  getClientSession(sessionId: Uuid): Promise<Result<WorkoutSession, NotFound | ReadError>>;
}

type Raw = Parameters<typeof toSession>[0];

async function read<T>(fn: string, args: Record<string, unknown>): Promise<Result<T, ReadError>> {
  const outcome = await callFunction(fn, args);
  if (outcome.kind === 'answer') return ok(outcome.body as T);
  return err(readError(outcome));
}

export const strengthTrainerReads: StrengthTrainerReads = {
  async listClientSessions(clientId, options) {
    const span = { p_client_id: clientId, p_from: null, p_to: options?.to ?? null };
    // Without a limit the three-argument read is called, as before.
    const args = options?.limit === undefined ? span : { ...span, p_limit: options.limit };
    const found = await read<Raw[]>('strength_list_client_sessions', args);
    return found.ok ? ok(found.value.map(toSession)) : found;
  },
  async listPreviousSessions(sessionId) {
    const found = await read<Raw[]>('strength_client_previous_sessions', { p_session_id: sessionId });
    return found.ok ? ok(found.value.map(toSession)) : found;
  },
  async getClientSession(sessionId) {
    const found = await read<Raw | null>('strength_get_client_session', { p_session_id: sessionId });
    if (!found.ok) return found;
    return found.value ? ok(toSession(found.value)) : err({ kind: 'not_found' });
  },
};
