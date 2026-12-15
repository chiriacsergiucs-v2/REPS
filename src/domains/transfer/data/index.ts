// transfer data (C-TR-04 getImportCandidates, C-TR-06 importWorkouts, F-023; C-TR-07 exportWorkouts, F-060). The
// candidate read is a read-only SQL function under row-level security (the caller's own rows; it stores nothing). The
// import is one command through `runCommand` (C-PL-01): the operation id and its payload are recorded on the device
// before sending, so a retry after a lost answer, a reload or a new sign-in resends the same id and the server imports
// once (BR-019, D-427). The
// exercise list and the session list are strength's own reads (transfer → strength is a V1 edge). The export is a
// read that records one event; it takes no parameter, so only the caller's own rows come back (AC-F060-03). The
// find-it harness passes an in-memory `TransferData`.
import { callFunction } from '../../../platform/backend/index.ts';
import { runCommand, type CommandError, type CommandName } from '../../../platform/commands/index.ts';
import {
  importDraftStore,
  importResultStore,
  purgeImportRecordsExcept,
  type DraftStoreError,
  type StorageUnavailable,
} from '../../../platform/device-store/index.ts';
import type { Invalid, Transport, Unauthenticated } from '../../../shared/errors.ts';
import type { AccountId, OperationId } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { CivilDate } from '../../../shared/time.ts';
import type { FoodEntry } from '../../food/index.ts';
import { backendServer, type Exercise, type WorkoutSession } from '../../strength/index.ts';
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
  type TransferError,
} from '../model/index.ts';

export type ReadError = Unauthenticated | Transport;
/** C-TR-10 refuses a range that is missing a bound or ends before it starts, as a typed value. */
export type FoodExportError = ReadError | Invalid<'from' | 'to'>;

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
  /** C-ST-12: live sessions between two civil dates (null = open); SCR-055 reads it to show the empty state. */
  listSessions(from: CivilDate | null, to: CivilDate | null): Promise<Result<WorkoutSession[], ReadError>>;
  /** C-TR-07: the caller's own rows; no client id is sent (AC-F060-03). One call is one export event. */
  exportWorkouts(): Promise<Result<ExportRow[], ReadError>>;
  /** C-TR-10: the caller's own live food entries between two civil dates and the day totals as read; no client id. */
  exportFood(from: CivilDate, to: CivilDate): Promise<Result<FoodExport, FoodExportError>>;
}

const IMPORT: CommandName = 'transfer_import_batch';

/** "90.00" → "90": numeric text keeps its scale; the app holds canonical decimals (D-408). */
function canonical(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

export const transferData: TransferData = {
  listExercises: () => backendServer.listExercises(),
  async getImportCandidates({ fingerprints, dates }) {
    const outcome = await callFunction('transfer_import_candidates', { p_fingerprints: fingerprints, p_dates: dates });
    if (outcome.kind === 'answer') return ok(outcome.body as ImportCandidates);
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    return err({ kind: 'unauthenticated' });
  },
  async importWorkouts(batch, opts) {
    const sent = await runCommand<ImportSummary, TransferError>(IMPORT, { p_batch: batch }, opts);
    // G-075: once the command is recorded on the device the import is "sent" and the draft goes (a command that could
    // not be recorded was not sent, so the draft stays for the next try).
    if (sent.ok || sent.error.kind !== 'storage_unavailable') await importDraftStore.remove(opts.accountId);
    return sent;
  },
  readImportDraft: (accountId) => importDraftStore.get(accountId, parseImportDraft),
  saveImportDraft: (draft) => importDraftStore.put(draft),
  discardImportDraft: (accountId) => importDraftStore.remove(accountId),
  readSentImport: (accountId) => importResultStore.get(accountId, parseSentImport),
  saveSentImport: (sent) => importResultStore.put(sent),
  discardSentImport: (accountId) => importResultStore.remove(accountId),
  purgeImportRecordsExcept: (keep) => purgeImportRecordsExcept(keep),
  listSessions: (from, to) => backendServer.listSessions(from, to),
  async exportWorkouts() {
    // C-TR-07 takes no parameter and no operation id: it is a read that records one event (contracts.md §3).
    const outcome = await callFunction('transfer_export_workouts', {});
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
    const body = outcome.body as { ok: boolean; value?: { rows: (Omit<ExportRow, 'load'> & { load: string })[] } };
    if (!body.ok || !body.value) return err({ kind: 'unauthenticated' });
    return ok(body.value.rows.map((r) => ({ ...r, load: canonical(r.load) })));
  },
  async exportFood(from, to) {
    // C-TR-10 is a read with no operation id and no client id (contracts.md §3): only the caller's own rows come back.
    const outcome = await callFunction('transfer_export_food', { p_from: from, p_to: to });
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
    const body = outcome.body as
      | { ok: true; value: FoodExport }
      | { ok: false; error: { kind: string; field?: string; code?: string } };
    if (!body.ok) {
      const e = body.error;
      return e.kind === 'invalid' && (e.field === 'from' || e.field === 'to')
        ? err({ kind: 'invalid', field: e.field, code: e.code ?? 'invalid' })
        : err({ kind: 'unauthenticated' });
    }
    const { entries, totals } = body.value;
    const dec = (v: Decimal | null): Decimal | null => (v === null ? null : canonical(v));
    const canonicalEntry = (e: FoodEntry): FoodEntry => ({
      ...e,
      labelEnergyValue: canonical(e.labelEnergyValue),
      energyValue: canonical(e.energyValue),
      portionQuantity: dec(e.portionQuantity),
      proteinPerBasis: dec(e.proteinPerBasis),
      fatPerBasis: dec(e.fatPerBasis),
      carbohydratePerBasis: dec(e.carbohydratePerBasis),
    });
    return ok({
      entries: entries.map(canonicalEntry),
      totals: totals.map((row) => ({ ...row, totalUnrounded: canonical(row.totalUnrounded) })),
    });
  },
};
