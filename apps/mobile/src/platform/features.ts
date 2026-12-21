// What the feature screens of coaching and transfer (src/features, Task 709) need from the platform and may not import
// themselves (EN-5: only this folder imports @reps/backend and @reps/device): the operation id, the typed command error
// and the resend of the account's pending commands. The account comes from the session (src/session/session.tsx), and
// authorization is never decided here: the database decides every read and write (ADR-009).
import { resendPendingCommands, type CommandError } from '@reps/backend';
import { newOperationId } from './commands.ts';

export { newOperationId, resendPendingCommands, type CommandError };
