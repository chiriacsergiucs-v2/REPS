// consent data (C-CO-01..C-CO-09, C-CO-12). Commands go through the command layer (C-PL-01); reads go through the
// backend door under row-level security, so the database decides what each account sees (ADR-009). Screens receive
// this interface; the find-it harness passes an in-memory implementation of the same interface (ui-tests.md §2).
// The invitation secret is sent only in a request body (D-410): acceptance is delivered without a device record, so
// the secret is never written to the device's pending-command store (UI-D25 keeps it to memory and the tab session).
import { callFunction, query, readError, type ReadError as BackendReadError } from '@reps/backend';
import { newOperationId, retryCommand, runCommand, type CommandError, type RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type {
  AcceptedConnection,
  Category,
  Connection,
  GrantChangeError,
  GrantState,
  GrantVersion,
  InvitationChangeError,
  InvitationError,
  InvitationPreview,
  InvitationSecret,
  IssuedInvitation,
  PendingInvitation,
} from '../model/types.ts';

export type ReadError = BackendReadError | Invalid;
export type CommandOpts = Pick<RunOptions, 'operationId' | 'accountId'>;

export interface ConsentData {
  /** C-CO-01. */
  createInvitation(
    input: { label: string },
    opts: CommandOpts,
  ): Promise<Result<IssuedInvitation, CommandError<Invalid<'label'>>>>;
  /** C-CO-02. */
  reissueInvitation(
    input: { invitationId: Uuid; baseRevision: number },
    opts: CommandOpts,
  ): Promise<Result<IssuedInvitation, CommandError<InvitationChangeError>>>;
  /** C-CO-03. */
  cancelInvitation(
    input: { invitationId: Uuid; baseRevision: number },
    opts: CommandOpts,
  ): Promise<Result<void, CommandError<InvitationChangeError>>>;
  /** C-CO-04: a signed-in query; records `invitation_opened` on the server, changes no consent state. */
  previewInvitation(secret: InvitationSecret): Promise<Result<InvitationPreview, InvitationError | ReadError>>;
  /** C-CO-05: grants exactly as ticked (BR-027). */
  acceptInvitation(
    input: { secret: InvitationSecret; share: Record<Category, boolean> },
    opts: CommandOpts,
  ): Promise<Result<AcceptedConnection, CommandError<InvitationError | Invalid<'share'>>>>;
  /** C-CO-06. */
  listPendingInvitations(): Promise<Result<PendingInvitation[], ReadError>>;
  /** C-CO-07. */
  listMyConnections(): Promise<Result<Connection[], ReadError>>;
  /** C-CO-12. */
  getConnection(input: { relationshipId: string }): Promise<Result<Connection, NotFound | ReadError>>;
  /** C-CO-08: `baseVersion` is the confirmed version on screen (D-431). */
  changeGrant(
    input: { relationshipId: Uuid; category: Category; state: GrantState; baseVersion: number },
    opts: CommandOpts,
  ): Promise<Result<{ version: number; state: GrantState }, CommandError<GrantChangeError>>>;
  /** C-CO-09. */
  getGrantHistory(input: { relationshipId: string }): Promise<Result<GrantVersion[], ReadError>>;
}

type ConnectionRow = {
  relationship_id: string;
  client_id: string;
  trainer_id: string;
  accepted_at: string;
  my_position: 'client' | 'trainer';
  client_display_name: string | null;
  client_email: string;
  trainer_display_name: string | null;
  trainer_email: string;
  client_label: string | null;
  workouts_state: GrantState;
  workouts_version: number;
  nutrition_state: GrantState;
  nutrition_version: number;
};
const CONNECTION_COLUMNS =
  'relationship_id, client_id, trainer_id, accepted_at, my_position, client_display_name, client_email, ' +
  'trainer_display_name, trainer_email, client_label, workouts_state, workouts_version, nutrition_state, ' +
  'nutrition_version';

type PendingRow = {
  id: string;
  label: string;
  issued_at: string;
  reissue_count: number;
  revision: number;
  expires_at: string | null;
  validity: 'valid' | 'expired';
};
type GrantRow = { id: string; relationship_id: string; category: Category; version: number; state: GrantState };
type GrantRowFull = GrantRow & { changed_at: string };

function toConnection(row: ConnectionRow): Connection {
  return {
    relationshipId: row.relationship_id as Uuid,
    myPosition: row.my_position,
    clientId: row.client_id as AccountId,
    trainerId: row.trainer_id as AccountId,
    clientName: row.client_display_name,
    clientEmail: row.client_email,
    clientLabel: row.client_label,
    trainerName: row.trainer_display_name,
    trainerEmail: row.trainer_email,
    acceptedAt: row.accepted_at as Instant,
    grants: {
      workouts: { state: row.workouts_state, version: row.workouts_version },
      nutrition: { state: row.nutrition_state, version: row.nutrition_version },
    },
  };
}

const secretArgs = (secret: InvitationSecret) =>
  'token' in secret ? { p_token: secret.token, p_code: null } : { p_token: null, p_code: secret.code };

export const consentData: ConsentData = {
  createInvitation({ label }, opts) {
    return runCommand<IssuedInvitation, Invalid<'label'>>('consent_create_invitation', { p_label: label }, opts);
  },
  reissueInvitation({ invitationId, baseRevision }, opts) {
    return runCommand<IssuedInvitation, InvitationChangeError>(
      'consent_reissue_invitation',
      { p_invitation_id: invitationId, p_base_revision: baseRevision },
      opts,
    );
  },
  async cancelInvitation({ invitationId, baseRevision }, opts) {
    const done = await runCommand<unknown, InvitationChangeError>(
      'consent_cancel_invitation',
      { p_invitation_id: invitationId, p_base_revision: baseRevision },
      opts,
    );
    return done.ok ? ok(undefined) : done;
  },
  async previewInvitation(secret) {
    const outcome = await callFunction('consent_preview_invitation', secretArgs(secret));
    switch (outcome.kind) {
      case 'answer': {
        const body = outcome.body as { ok: boolean; value?: InvitationPreview; error?: InvitationError };
        if (body?.ok === true && body.value) return ok(body.value);
        if (body?.ok === false && body.error) return err(body.error);
        return err({ kind: 'invalid', field: 'unknown', code: 'shape' });
      }
      default:
        // A database error is `Unconfirmed` (Task 790): its SQLSTATE stays in the data layer, never in screen state.
        return err(readError(outcome));
    }
  },
  acceptInvitation({ secret, share }, opts) {
    // Delivered without a device record (the secret stays out of IndexedDB); a retry uses the same operation id.
    return retryCommand<AcceptedConnection, InvitationError | Invalid<'share'>>(
      'consent_accept_invitation',
      { ...secretArgs(secret), p_share_workouts: share.workouts, p_share_nutrition: share.nutrition },
      opts.operationId,
    );
  },
  async listPendingInvitations() {
    const rows = await query<PendingRow>(
      'consent_pending_invitations',
      'id, label, issued_at, reissue_count, revision, expires_at, validity',
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .map((r) => ({
          id: r.id as Uuid,
          label: r.label,
          issuedAt: r.issued_at as Instant,
          reissueCount: r.reissue_count,
          revision: r.revision,
          expiresAt: r.expires_at as Instant | null,
          validity: r.validity,
        }))
        .sort((a, b) => (a.issuedAt < b.issuedAt ? 1 : a.issuedAt > b.issuedAt ? -1 : 0)),
    );
  },
  async listMyConnections() {
    const rows = await query<ConnectionRow>('consent_my_connections', CONNECTION_COLUMNS);
    return rows.ok ? ok(rows.value.map(toConnection)) : err(readError(rows.error));
  },
  async getConnection({ relationshipId }) {
    const listed = await listOnce();
    if (!listed.ok) return listed;
    const found = listed.value.find((c) => c.relationshipId === relationshipId);
    return found ? ok(found) : err({ kind: 'not_found' });
  },
  async changeGrant({ relationshipId, category, state, baseVersion }, opts) {
    const input = {
      p_relationship_id: relationshipId,
      p_category: category,
      p_state: state,
      p_base_version: baseVersion,
    };
    // Sharing widens access, so it is never resent on its own: no device record, a retry is the person's. A revocation
    // stays recorded and is resent at the next launch (D-427).
    const done =
      state === 'shared'
        ? await retryCommand<{ version: number; state: GrantState }, GrantChangeError>(
            'consent_change_grant',
            input,
            opts.operationId,
          )
        : await runCommand<{ version: number; state: GrantState }, GrantChangeError>(
            'consent_change_grant',
            input,
            opts,
          );
    return done.ok ? ok({ version: done.value.version, state: done.value.state }) : done;
  },
  async getGrantHistory({ relationshipId }) {
    const rows = await query<GrantRowFull>(
      'consent_grant_versions',
      'id, relationship_id, category, version, state, changed_at',
      { relationship_id: relationshipId },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((r) => r.relationship_id === relationshipId)
        .map((r) => ({
          id: r.id as Uuid,
          category: r.category,
          version: r.version,
          state: r.state,
          changedAt: r.changed_at as Instant,
        }))
        .sort((a, b) => (a.changedAt < b.changedAt ? 1 : a.changedAt > b.changedAt ? -1 : b.version - a.version)),
    );
  },
};

/**
 * The pinned widgets of one render each ask for their connection at once: those calls share one read. It is dropped in
 * the next microtask, so a later call (after a grant change, or for another account) always reads again.
 */
let shared: ReturnType<ConsentData['listMyConnections']> | null = null;
function listOnce() {
  if (!shared) {
    shared = consentData.listMyConnections();
    queueMicrotask(() => {
      shared = null;
    });
  }
  return shared;
}

/** One operation id per intended action (BR-019); re-exported so screens do not reach into the platform twice. */
export const newConsentOperationId = (): OperationId => newOperationId();
