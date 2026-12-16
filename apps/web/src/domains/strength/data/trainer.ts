// strength reads of the trainer views (C-ST-12 with `clientId`, C-ST-13; WP-059). Invoker functions: row-level security
// decides every row through private.can_read (ADR-009, BR-023), so a read the trainer may not make answers like a
// missing id (D-424): an empty list or `not_found`. No aggregate is read (BR-025). Kept apart from `StrengthServer`
// so the owner's screens and their fakes are unchanged; the find-it harness passes an in-memory implementation.
import { callFunction } from '../../../platform/backend/index.ts';
import type { NotFound } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { WorkoutSession } from '../model/types.ts';
import { toSession, type ReadError } from './server.ts';

export interface StrengthTrainerReads {
  /** C-ST-12 for a trainer: the client's sessions the caller may read now, newest first (D-350); empty when none. */
  listClientSessions(clientId: AccountId): Promise<Result<WorkoutSession[], ReadError>>;
  /** C-ST-13 for a trainer: `not_found` when absent, deleted or not readable now (indistinguishable, D-424). */
  getClientSession(sessionId: Uuid): Promise<Result<WorkoutSession, NotFound | ReadError>>;
}

type Raw = Parameters<typeof toSession>[0];

async function read<T>(fn: string, args: Record<string, unknown>): Promise<Result<T, ReadError>> {
  const outcome = await callFunction(fn, args);
  if (outcome.kind === 'answer') return ok(outcome.body as T);
  if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
  return err({ kind: 'unauthenticated' });
}

export const strengthTrainerReads: StrengthTrainerReads = {
  async listClientSessions(clientId) {
    const found = await read<Raw[]>('strength_list_client_sessions', {
      p_client_id: clientId,
      p_from: null,
      p_to: null,
    });
    return found.ok ? ok(found.value.map(toSession)) : found;
  },
  async getClientSession(sessionId) {
    const found = await read<Raw | null>('strength_get_client_session', { p_session_id: sessionId });
    if (!found.ok) return found;
    return found.value ? ok(toSession(found.value)) : err({ kind: 'not_found' });
  },
};
