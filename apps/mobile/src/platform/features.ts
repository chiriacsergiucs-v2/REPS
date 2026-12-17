// What the feature screens of coaching and transfer (src/features, Task 709) need from the platform and may not import
// themselves (EN-5: only this folder imports @ritm/backend and @ritm/device): the operation id, the typed command error
// and the resend of the account's pending commands. The account comes from the session (src/session/session.tsx), and
// authorization is never decided here: the database decides every read and write (ADR-009).
import { resendPendingCommands, type CommandError } from '@ritm/backend';
import type { Uuid } from '@ritm/shared/ids';
import { newOperationId } from './commands.ts';

export { newOperationId, resendPendingCommands, type CommandError };

/** A new random uuid for an id the client mints (an imported session's id, data-model.md); an operation id is one. */
export function newUuid(): Uuid {
  return newOperationId() as string as Uuid;
}
