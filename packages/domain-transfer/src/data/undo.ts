// transfer undo of one import batch (Task 199 over Task 198; PF-120 / F-053): the preview and the confirmed undo.
// The undo is the command `transfer_undo_import` (C-TR-12): the database soft-deletes the batch's sessions still at
// revision 1 and keeps the revised ones (protected); it decides, the device only shows. The preview reads the live
// sessions through strength's own list (transfer → strength is a V1 edge) and sorts the batch's sessions the same way
// (revision 1 = untouched), so the confirm shows what the server is about to do; the server's answer is the result.
// Kept apart from `TransferData` so the wizard screens and their fakes are unchanged; the result screen takes it as a prop.
import { runCommand, type CommandError } from '@reps/backend';
import { backendServer } from '@reps/domain-strength';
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
    const live = await backendServer.listSessions(null, null);
    if (!live.ok) return err(live.error);
    const batch = new Set<string>(sessionIds);
    const removable: UndoSession[] = [];
    const protectedSessions: UndoSession[] = [];
    for (const s of live.value) {
      if (!batch.has(s.id) || s.deletedAt !== null) continue;
      const row = { sessionId: s.id, sessionDate: s.sessionDate, setCount: s.sets.length };
      (s.revision === 1 ? removable : protectedSessions).push(row);
    }
    const byDate = (a: UndoSession, b: UndoSession) => a.sessionDate.localeCompare(b.sessionDate);
    return ok({ removable: removable.sort(byDate), protectedSessions: protectedSessions.sort(byDate) });
  },
  undoImport: (batchId, opts) =>
    runCommand<UndoResult, UndoError>('transfer_undo_import', { p_batch_id: batchId }, opts),
};
