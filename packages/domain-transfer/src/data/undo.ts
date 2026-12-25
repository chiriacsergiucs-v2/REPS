// transfer undo of one import batch (Task 199 over Task 198; PF-120 / F-053): the preview and the confirmed undo.
// The undo is the command `transfer_undo_import` (C-TR-12): the database soft-deletes the batch's sessions still at
// revision 1 and keeps the revised ones (protected); it decides, the device only shows. The preview reads the batch's
// live sessions through `transfer_preview_undo` (row-level security) and sorts them the same way (revision 1 =
// untouched), so the confirm shows what the server is about to do; the server's answer is the result.
// Kept apart from `TransferData` so the wizard screens and their fakes are unchanged; the result screen takes it as a prop.
import { callFunction, readError, runCommand, type CommandError } from '@reps/backend';
import type { CommonCommandError, Denied } from '@reps/shared/errors';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { ReadError } from './index.ts';

export type UndoSession = { sessionId: Uuid; sessionDate: CivilDate; setCount: number };
/** What an undo would do now: `removable` are untouched since the import, `protectedSessions` were revised by the client. */
export type UndoPreview = { removable: UndoSession[]; protectedSessions: UndoSession[] };
/** C-TR-12 answer: ids and counts only. */
export type UndoResult = {
  batchId: Uuid;
  removedSessionIds: Uuid[];
  protectedSessionIds: Uuid[];
  removedCount: number;
  protectedCount: number;
};
export type UndoError = Denied | CommonCommandError;

export interface TransferUndo {
  /** The batch's live sessions sorted into removable and protected; reads only, stores nothing. */
  previewUndo(sessionIds: readonly Uuid[]): Promise<Result<UndoPreview, ReadError>>;
  /** C-TR-12; a retry passes the same operation id. */
  undoImport(
    batchId: Uuid,
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<UndoResult, CommandError<UndoError>>>;
}

export const transferUndo: TransferUndo = {
  async previewUndo(sessionIds) {
    const outcome = await callFunction('transfer_preview_undo', { p_session_ids: sessionIds });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const removable: UndoSession[] = [];
    const protectedSessions: UndoSession[] = [];
    // The function answers oldest first.
    for (const { revision, ...row } of outcome.body as (UndoSession & { revision: number })[]) {
      (revision === 1 ? removable : protectedSessions).push(row);
    }
    return ok({ removable, protectedSessions });
  },
  undoImport: (batchId, opts) =>
    runCommand<UndoResult, UndoError>('transfer_undo_import', { p_batch_id: batchId }, opts),
};
