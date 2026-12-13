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
import type { Transport, Unauthenticated } from '../../../shared/errors.ts';
import type { AccountId, OperationId } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { backendServer, type Exercise, type WorkoutSession } from '../../strength/index.ts';
import type { ExportRow, ImportBatchPayload, ImportCandidates, ImportSummary, TransferError } from '../model/index.ts';

export type ReadError = Unauthenticated | Transport;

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
  /** C-ST-12: live sessions between two civil dates (null = open); SCR-055 reads it to show the empty state. */
  listSessions(from: CivilDate | null, to: CivilDate | null): Promise<Result<WorkoutSession[], ReadError>>;
  /** C-TR-07: the caller's own rows; no client id is sent (AC-F060-03). One call is one export event. */
  exportWorkouts(): Promise<Result<ExportRow[], ReadError>>;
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
  importWorkouts: (batch, opts) => runCommand<ImportSummary, TransferError>(IMPORT, { p_batch: batch }, opts),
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
};
