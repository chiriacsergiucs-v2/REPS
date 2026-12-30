// The data adapters of the health domain (Task 364, ADR-057). The database decides what each account sees and writes
// (ADR-009); nothing is logged (QG-05). Writes keep no device record, so no cycle value is stored on the device; a
// withdrawal carries no value and is recorded and resent (D-427).
import { callFunction, query, queryAll, readError, type ReadError as BackendReadError } from '@reps/backend';
import { retryCommand, runCommand, type CommandError, type RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { ConsentRequired, Denied, Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';
import {
  CYCLE_CONSENT_VERSION,
  type CycleConsent,
  type CycleEntry,
  type CycleEntryInput,
  type CycleShare,
  type Flow,
  type ShareParts,
  type Symptom,
  type TrainerCycle,
} from '../model/index.ts';

export type HealthReadError = BackendReadError | Invalid;
/** As the server answers a stale base: the revision it holds now. */
export type CycleStale = { kind: 'stale_revision'; currentRevision: number };
export type HealthCommandError = CommandError<ConsentRequired | CycleStale | Denied | NotFound | Invalid>;
export type HealthCommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;
type Done = Promise<Result<unknown, HealthCommandError>>;

export interface HealthData {
  /** The newest consent record of the account; null when none was ever given. */
  getConsent(): Promise<Result<CycleConsent | null, BackendReadError>>;
  giveConsent(opts: HealthCommandOpts): Done;
  withdrawConsent(opts: HealthCommandOpts): Done;
  /** The live entries, newest day first; none without a current consent. */
  listEntries(): Promise<Result<CycleEntry[], BackendReadError>>;
  /** Base revision 0 means no live entry for that day. */
  saveEntry(input: { entry: CycleEntryInput; baseRevision: number }, opts: HealthCommandOpts): Done;
  deleteEntry(input: { entryId: Uuid; baseRevision: number }, opts: HealthCommandOpts): Done;
  /** Permanent: every entry and share of the account. */
  deleteAll(opts: HealthCommandOpts): Done;
  /** The estimated next period start; null without consent or with too few cycles. */
  estimate(): Promise<Result<CivilDate | null, BackendReadError>>;
  listShares(): Promise<Result<CycleShare[], BackendReadError>>;
  setSharing(
    input: { relationshipId: Uuid; baseRevision: number; parts: ShareParts },
    opts: HealthCommandOpts,
  ): Done;
  /** The shared parts of a client; null when nothing is shared with this trainer. */
  trainerCycle(input: {
    clientId: AccountId;
    from: CivilDate;
    to: CivilDate;
  }): Promise<Result<TrainerCycle | null, HealthReadError>>;
}

type ConsentRow = { id: string; text_version: string; given_at: string; withdrawn_at: string | null };
type EntryRow = {
  id: string;
  journal_date: string;
  period_start: boolean;
  period_end: boolean;
  flow: Flow | null;
  symptoms: Symptom[];
  note: string | null;
  revision: number;
  deleted_at: string | null;
};
type ShareRow = {
  relationship_id: string;
  revision: number;
  share_dates: boolean;
  share_flow: boolean;
  share_symptoms: boolean;
  share_notes: boolean;
  share_estimate: boolean;
};

type Body<T> = { ok: true; value: T } | { ok: false; error: { kind: string } };

const send = (name: Parameters<typeof retryCommand>[0], args: Record<string, unknown>, opts: HealthCommandOpts): Done =>
  retryCommand<unknown, ConsentRequired | CycleStale | Denied | NotFound | Invalid>(name, args, opts.operationId);

export const healthData: HealthData = {
  async getConsent() {
    const rows = await query<ConsentRow>(
      'health_cycle_consents',
      'id, text_version, given_at, withdrawn_at',
      {},
      undefined,
      { column: 'given_at', ascending: false },
    );
    if (!rows.ok) return err(readError(rows.error));
    // A current record wins over the order: a withdrawn and a new one may carry the same instant.
    const row = rows.value.find((r) => r.withdrawn_at === null) ?? rows.value[0];
    return ok(
      row
        ? {
            id: row.id as Uuid,
            textVersion: row.text_version,
            givenAt: row.given_at as Instant,
            withdrawnAt: row.withdrawn_at as Instant | null,
          }
        : null,
    );
  },
  giveConsent: (opts) => send('health_give_cycle_consent', { p_text_version: CYCLE_CONSENT_VERSION }, opts),
  withdrawConsent: (opts) =>
    runCommand<unknown, NotFound>('health_withdraw_cycle_consent', {}, opts),
  async listEntries() {
    const rows = await queryAll<EntryRow>(
      'health_cycle_entries',
      'id, journal_date, period_start, period_end, flow, symptoms, note, revision, deleted_at',
      'journal_date',
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.deleted_at === null)
        .map((row) => ({
          id: row.id as Uuid,
          journalDate: row.journal_date as CivilDate,
          periodStart: row.period_start,
          periodEnd: row.period_end,
          flow: row.flow,
          symptoms: row.symptoms,
          note: row.note,
          revision: row.revision,
        }))
        .reverse(),
    );
  },
  saveEntry: ({ entry, baseRevision }, opts) =>
    send('health_save_cycle_entry', { p_base_revision: baseRevision, p_entry: entry }, opts),
  deleteEntry: ({ entryId, baseRevision }, opts) =>
    send(
      'health_set_cycle_entry_deleted',
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: true },
      opts,
    ),
  deleteAll: (opts) => send('health_delete_cycle_data', {}, opts),
  async estimate() {
    const outcome = await callFunction('health_cycle_estimate', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    return ok((outcome.body ?? null) as CivilDate | null);
  },
  async listShares() {
    const rows = await query<ShareRow>(
      'health_cycle_shares',
      'relationship_id, revision, share_dates, share_flow, share_symptoms, share_notes, share_estimate',
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value.map((row) => ({
        relationshipId: row.relationship_id as Uuid,
        revision: row.revision,
        parts: {
          dates: row.share_dates,
          flow: row.share_flow,
          symptoms: row.share_symptoms,
          notes: row.share_notes,
          estimate: row.share_estimate,
        },
      })),
    );
  },
  setSharing: ({ relationshipId, baseRevision, parts }, opts) =>
    send(
      'health_set_cycle_sharing',
      { p_relationship_id: relationshipId, p_base_revision: baseRevision, p_parts: parts },
      opts,
    ),
  async trainerCycle({ clientId, from, to }) {
    const outcome = await callFunction('health_trainer_cycle', { p_client_id: clientId, p_from: from, p_to: to });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body<TrainerCycle>;
    if (body.ok) return ok(body.value);
    // Nothing shared is an answer, not a failure: it replaces what was shown before (BR-024).
    if (body.error.kind === 'denied') return ok(null);
    if (body.error.kind === 'unauthenticated') return err({ kind: 'unauthenticated' });
    if (body.error.kind === 'invalid') return err(body.error as Invalid);
    return err({ kind: 'unconfirmed' });
  },
};
