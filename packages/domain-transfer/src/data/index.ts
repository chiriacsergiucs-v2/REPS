// transfer data (C-TR-04 getImportCandidates, C-TR-06 importWorkouts, F-023; C-TR-07 exportWorkouts, F-060). The
// candidate read is a read-only SQL function under row-level security (the caller's own rows; it stores nothing). The
// import is one command through `runCommand` (C-PL-01): the operation id and its payload are recorded on the device
// before sending, so a retry after a lost answer, a reload or a new sign-in resends the same id and the server imports
// once (BR-019, D-427). The
// exercise list and the session list are strength's own reads (transfer → strength is a V1 edge). The export is a
// read that records one event; it takes no parameter, so only the caller's own rows come back (AC-F060-03). The
// find-it harness passes an in-memory `TransferData`.
import { callFunction, readError, type ReadError as BackendReadError } from '@reps/backend';
import { runCommand, type CommandError, type CommandName } from '@reps/backend';
import {
  importDraftStore,
  importResultStore,
  pendingCommands,
  purgeImportRecordsExcept,
  type DraftStoreError,
  type StorageUnavailable,
} from '@reps/device';
import type { AccountId, OperationId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { canonicalDecimal as canonical } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import type { FoodExportError } from './export-food.ts';
import { backendServer, type Exercise } from '@reps/domain-strength';
import {
  parseImportDraft,
  parseSentImport,
  type ExportRow,
  type FoodExport,
  type ImportBatchPayload,
  type ImportCandidates,
  type ImportDraft,
  type SentImport,
  type ImportSummary,
  type JournalExport,
  type TransferError,
} from '../model/index.ts';

export type { FoodExportError };
export type ReadError = BackendReadError;

export interface TransferData {
  /** C-ST-01 with an empty text: every own exercise (SCR-052). */
  listExercises(): Promise<Result<Exercise[], ReadError>>;
  /** C-TR-04: already imported fingerprints and manual sets on the given dates; stores nothing. */
  getImportCandidates(input: { fingerprints: string[]; dates: string[] }): Promise<Result<ImportCandidates, ReadError>>;
  /** C-TR-06: one server operation; a retry passes the same operation id and the same payload. */
  importWorkouts(
    batch: ImportBatchPayload,
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<ImportSummary, CommandError<TransferError>>>;
  /** G-075: the account's same-device import draft (C-PL-03 pattern); `null` when there is none. */
  readImportDraft(accountId: AccountId): Promise<Result<ImportDraft | null, DraftStoreError>>;
  /** G-075: a full replace of the account's draft; resolves after it is on the device. */
  saveImportDraft(draft: ImportDraft): Promise<Result<ImportDraft, StorageUnavailable>>;
  /** G-075: removes the draft (import sent, "Anulează importul", sign-out). */
  discardImportDraft(accountId: AccountId): Promise<Result<null, StorageUnavailable>>;
  /** G-133: the answered result of an import resent at launch, kept on the device until seen; `null` when none. */
  readSentImport(accountId: AccountId): Promise<Result<SentImport | null, DraftStoreError>>;
  saveSentImport(sent: SentImport): Promise<Result<SentImport, StorageUnavailable>>;
  discardSentImport(accountId: AccountId): Promise<Result<null, StorageUnavailable>>;
  /** G-133 (D-472): at launch, drops the import draft and result of every account but the signed-in one (`null`: none). */
  purgeImportRecordsExcept(keep: AccountId | null): Promise<Result<null, StorageUnavailable>>;
  /** C-TR-07: the caller's own rows; no client id is sent (AC-F060-03). One call is one export event. */
  exportWorkouts(): Promise<Result<ExportRow[], ReadError>>;
  /** C-TR-10: the caller's own live food entries between two civil dates and the day totals as read; no client id. */
  exportFood(from: CivilDate, to: CivilDate): Promise<Result<FoodExport, FoodExportError>>;
  /** C-TR-18: every own journal row, open without health consent; no client id (ADR-044). */
  exportJournal(): Promise<Result<JournalExport, ReadError>>;
}

const IMPORT: CommandName = 'transfer_import_batch';

export const transferData: TransferData = {
  listExercises: () => backendServer.listExercises(),
  async getImportCandidates({ fingerprints, dates }) {
    const outcome = await callFunction('transfer_import_candidates', { p_fingerprints: fingerprints, p_dates: dates });
    if (outcome.kind === 'answer') return ok(outcome.body as ImportCandidates);
    return err(readError(outcome));
  },
  async importWorkouts(batch, opts) {
    const sent = await runCommand<ImportSummary, TransferError>(IMPORT, { p_batch: batch }, opts);
    // G-075: the draft goes once the import is stored, or is recorded on the device and still pending. A refused command,
    // one that could not be recorded, or one refused as offline before that keeps the draft for the next try (P1-40).
    let recorded = sent.ok || sent.error.kind === 'unconfirmed' || sent.error.kind === 'unauthenticated';
    if (!sent.ok && sent.error.kind === 'offline') {
      const pending = await pendingCommands.list(opts.accountId);
      recorded = pending.ok && pending.value.some((c) => c.operationId === opts.operationId);
    }
    if (recorded) await importDraftStore.remove(opts.accountId);
    return sent;
  },
  readImportDraft: (accountId) => importDraftStore.get(accountId, parseImportDraft),
  saveImportDraft: (draft) => importDraftStore.put(draft),
  discardImportDraft: (accountId) => importDraftStore.remove(accountId),
  readSentImport: (accountId) => importResultStore.get(accountId, parseSentImport),
  saveSentImport: (sent) => importResultStore.put(sent),
  discardSentImport: (accountId) => importResultStore.remove(accountId),
  purgeImportRecordsExcept: (keep) => purgeImportRecordsExcept(keep),
  async exportWorkouts() {
    // C-TR-07 takes no parameter and no operation id: it is a read that records one event (contracts.md §3).
    const outcome = await callFunction('transfer_export_workouts', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok: boolean; value?: { rows: (Omit<ExportRow, 'load'> & { load: string })[] } };
    if (!body.ok || !body.value) return err({ kind: 'unauthenticated' });
    return ok(body.value.rows.map((r) => ({ ...r, load: canonical(r.load) })));
  },
  // Its own chunk: only the export screen reads food, so the start bundle stays within its budget (QG-18, D-481).
  async exportFood(from, to) {
    let chunk;
    try {
      chunk = await import('./export-food.ts');
    } catch {
      // The chunk did not load (offline, or a newer deploy removed it): a failed read, not an endless wait.
      return err({ kind: 'unconfirmed' });
    }
    return chunk.readFoodExport(from, to);
  },
  async exportJournal() {
    const outcome = await callFunction('transfer_export_journal', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok: boolean; value?: JournalExport };
    if (!body.ok || !body.value) return err({ kind: 'unauthenticated' });
    return ok(body.value);
  },
};
