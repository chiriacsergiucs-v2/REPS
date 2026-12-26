// identity data (C-ID-01..C-ID-06). The auth calls go through the backend door (ADR-007, EN-5); the profile is read
// under row-level security (own row only, BR-047) and renamed by one command (C-PL-01). Screens receive this
// interface; the find-it harness passes an in-memory implementation of the same interface (ui-tests.md §2).
import {
  adoptLinkedAccount,
  callFunction,
  currentSession,
  dismissLinkedAccount,
  endSession,
  linkedAccount,
  onSessionChange,
  query,
  requestEmailCode,
  storedSession,
  verifyEmailCode,
  type AuthRefusal,
  type BackendSession,
  type Truncated,
  readError,
  retryCommand,
} from '@reps/backend';
import { runCommand, type CommandError, overwrites } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Denied, Invalid, NotFound, StaleRevision, Transport, Unauthenticated } from '@reps/shared/errors';
import type { DashboardLayout, Surface } from '@reps/shared/dashboard';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';
import type { DashboardLayoutRecord, LayoutRefusal, NamedLayout, NamedLayoutRefusal } from './layout-types.ts';
import { HEALTH_CONSENT_VERSION, type HealthConsent } from '../model/consent.ts';
import type {
  AppDefaults,
  AppSetting,
  AppSettingKey,
  AppSettings,
  OnboardingSeen,
  Profile,
  Session,
  SignInError,
} from '../model/types.ts';
import type { RecallState } from '../model/recall.ts';
import type { NotificationDraft, NotificationPreference, PreferenceField } from '../model/notification.ts';
import { toPreference } from './notification.ts';
import { FALLBACK_DEFAULTS, MODES, SURFACES } from '@reps/shared/appearance';

export type { DashboardLayoutRecord, LayoutRefusal, NamedLayout, NamedLayoutRefusal } from './layout-types.ts';
export {
  createDashboardController,
  type CachedLayouts,
  type DashboardContext,
  type DashboardController,
  type DashboardLayoutData,
  type DashboardLayoutStore,
  type DashboardPlatform,
  type DashboardReadContext,
  type DashboardSnapshot,
  type DashboardSync,
} from './dashboard-controller.ts';

export interface IdentityData {
  /** C-ID-01. `returnTo` stays in the app's URL (`next`); it is not sent, since the code is typed in the app. */
  requestSignInCode(input: { email: string; returnTo?: string }): Promise<Result<void, SignInError>>;
  /** C-ID-02. The first sign-in creates the account (trigger on the auth user, data-model.md §4.1). */
  verifySignInCode(input: { email: string; code: string }): Promise<Result<Session, SignInError>>;
  /** C-ID-03. The device's session, refreshed silently; offline, the stored session keeps the account (ADR-010). */
  restoreSession(): Promise<Result<Session | null, Transport>>;
  /** C-ID-04. Ends the session on this device; the account's draft stays on the device (F-001 E2). */
  signOut(): Promise<void>;
  /** C-ID-05. */
  getMyProfile(): Promise<Result<Profile, Unauthenticated | Transport | Truncated>>;
  /** C-ID-06. */
  updateDisplayName(
    input: { displayName: string | null },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<Profile, CommandError<Invalid<'displayName'>>>>;
  /** C-ID-09. Every health consent record of the account (own rows only, row-level security). */
  getHealthConsents(): Promise<Result<HealthConsent[], Unauthenticated | Transport | Truncated>>;
  /** C-ID-07. Gives consent to the text version shown (`HEALTH_CONSENT_VERSION`); answers the current record. */
  giveHealthConsent(opts: {
    operationId: OperationId;
    accountId: AccountId;
  }): Promise<Result<HealthConsent, CommandError<Invalid<'textVersion'>>>>;
  /** C-ID-08. Withdraws the current consent; `not_found` when none is current. */
  withdrawHealthConsent(opts: {
    operationId: OperationId;
    accountId: AccountId;
  }): Promise<Result<HealthConsent, CommandError<NotFound>>>;
  /** C-ID-10 (Task 694). The caller's own admin status; it only shows or hides the entry, the database decides. */
  isAdmin(): Promise<Result<boolean, Unauthenticated | Transport>>;
  /** C-ID-11. The app settings every signed-in account reads (defaults, and the glass limit). */
  getAppSettings(): Promise<Result<AppSettings, Unauthenticated | Transport | Truncated>>;
  /** C-ID-12. Admin only; a non-admin gets `denied` and nothing is stored. Idempotent by operation id. */
  setAppSetting(
    input: { key: AppSettingKey; value: string; baseRevision: number },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<
    Result<AppSetting, CommandError<Denied | Invalid<'key' | 'value' | 'baseRevision'> | StaleRevision<AppSetting>>>
  >;
  /** C-ID-13. The account's own layout of the surface, or null when none is stored (AC-F098-07). */
  getDashboardLayout(input: {
    surface: Surface;
  }): Promise<Result<DashboardLayoutRecord | null, Unauthenticated | Transport | Invalid<'layout'>>>;
  /**
   * C-ID-14. Saves the layout on `baseRevision` (null for the first save); a stale base answers the current record and
   * stores nothing (AC-F098-08). Idempotent by operation id (BR-019).
   */
  setDashboardLayout(
    input: { surface: Surface; layout: DashboardLayout; baseRevision: number | null },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<DashboardLayoutRecord, CommandError<LayoutRefusal | StaleRevision<DashboardLayoutRecord>>>>;
  /** C-ID-23: the named layouts of one surface, by name (ADR-054). */
  listNamedLayouts(input: {
    surface: Surface;
  }): Promise<Result<NamedLayout[], Unauthenticated | Transport | Invalid<'layout'>>>;
  /** C-ID-24: without `id` a new one; with `id` and its revision, a new name or widgets for it. */
  saveNamedLayout(
    input: { surface: Surface; name: string; layout: DashboardLayout; id: Uuid | null; baseRevision: number | null },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<NamedLayout, CommandError<NamedLayoutRefusal>>>;
  /** C-ID-25: a layout already gone answers the same. */
  deleteNamedLayout(
    input: { id: Uuid },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<null, CommandError<Invalid<'operationId'>>>>;
  /** C-ID-15 (Task 222). The recall sheet's dismissal state of the account, or null when it was never dismissed. */
  getRecallState(): Promise<Result<RecallState | null, Unauthenticated | Transport>>;
  /**
   * C-ID-16 (Task 222). Dismisses the recall sheet on the account's civil date `dismissedOn`; the server stores that
   * date plus one month. Idempotent by operation id.
   */
  dismissRecall(
    input: { dismissedOn: CivilDate },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<RecallState, CommandError<Invalid<'dismissedOn'>>>>;
  /** C-ID-19 (Task 109). The account's own notification preferences (none until one is saved); owner only, row-level security. */
  getNotificationPreferences(): Promise<Result<NotificationPreference[], Unauthenticated | Transport>>;
  /**
   * C-ID-20 (Task 109). Saves one preference (and switches it on or off: `enabled`) on `baseRevision` (0 when none is
   * stored); a stale base answers the current row, or null, and stores nothing. Idempotent by operation id.
   */
  saveNotificationPreference(
    input: { draft: NotificationDraft; baseRevision: number },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<
    Result<
      NotificationPreference,
      CommandError<Invalid<PreferenceField> | StaleRevision<NotificationPreference | null>>
    >
  >;
  /**
   * Task 479. Records that the account has seen the onboarding; the first time is kept. Idempotent by operation id.
   */
  markOnboardingSeen(opts: {
    operationId: OperationId;
    accountId: AccountId;
  }): Promise<Result<OnboardingSeen, CommandError<never>>>;
  /** Task 480. Whether the account has seen the onboarding. Absent in fakes that do not exercise it. */
  getOnboardingSeen?(): Promise<Result<boolean, Unauthenticated | NotFound | Transport | Truncated>>;
  /** Calls `notify(null)` when the session ends without a sign-out from this app (expiry, revocation). */
  watchSession(notify: (session: Session | null) => void): () => void;
}

/** The layout record parser loads on demand: it brings the shared model's shape rules, which first paint does not need (D-481). */
const loadRecord = () => import('./layout-record.ts');

const toSession = (s: BackendSession): Session => ({ accountId: s.accountId, email: s.email, expiresAt: s.expiresAt });

function signInError(e: AuthRefusal | Transport): SignInError {
  return e.kind === 'refused' ? { kind: 'code_invalid_or_expired' } : e;
}

type ProfileRow = { id: string; email: string; display_name: string | null; created_at: string };
type SettingRow = { key: string; value: string; revision: number };
type ConsentRow = { id: string; text_version: string; given_at: string; withdrawn_at: string | null };

/** The rows of `identity_app_settings` as the app's settings; a missing or unknown row keeps the fallback (ADR-031 point 7). */
export function toAppSettings(rows: ReadonlyArray<SettingRow>): AppSettings {
  const by = new Map(rows.map((r) => [r.key, r] as const));
  const mode = by.get('default_mode')?.value;
  const surface = by.get('default_surface')?.value;
  const allowed = by.get('glass_allowed')?.value;
  const defaults: AppDefaults = {
    mode: MODES.find((m) => m === mode) ?? FALLBACK_DEFAULTS.mode,
    surface: SURFACES.find((x) => x === surface) ?? FALLBACK_DEFAULTS.surface,
    glassAllowed: allowed === 'false' ? false : FALLBACK_DEFAULTS.glassAllowed,
  };
  return {
    defaults,
    revisions: {
      default_mode: by.get('default_mode')?.revision ?? 1,
      default_surface: by.get('default_surface')?.revision ?? 1,
      glass_allowed: by.get('glass_allowed')?.revision ?? 1,
    },
  };
}

/**
 * C-ID-21: a sign-in link of another account than the one on this device waits for the user's answer (ADR-007 R-04).
 * Only the web app has such links: no link signs anyone in on the phone (owner decision, 2026-12-22).
 */
export interface SignInLinkData {
  /** The link's account, once the session is restored; null when nothing waits. */
  waiting(): { email: string } | null;
  /** Signs in to the link's account; the caller signs the other account out first. */
  accept(): Promise<Result<Session, SignInError>>;
  /** Keeps the account on this device and forgets the link. */
  decline(): void;
}

export const signInLinkData: SignInLinkData = {
  waiting() {
    const account = linkedAccount();
    return account ? { email: account.email } : null;
  },
  async accept() {
    const adopted = await adoptLinkedAccount();
    return adopted.ok ? ok(toSession(adopted.value)) : err(signInError(adopted.error));
  },
  decline: dismissLinkedAccount,
};

export const identityData: IdentityData = {
  async requestSignInCode({ email }) {
    const sent = await requestEmailCode(email);
    return sent.ok ? sent : err(signInError(sent.error));
  },
  async verifySignInCode({ email, code }) {
    const verified = await verifyEmailCode(email, code);
    return verified.ok ? ok(toSession(verified.value)) : err(signInError(verified.error));
  },
  async restoreSession() {
    const restored = await currentSession();
    if (restored.ok) return ok(restored.value ? toSession(restored.value) : null);
    const stored = storedSession();
    return stored ? ok(toSession(stored)) : restored;
  },
  signOut: endSession,
  async getMyProfile() {
    const rows = await query<ProfileRow>('identity_profiles', 'id, email, display_name, created_at');
    if (!rows.ok) {
      return err(readError(rows.error));
    }
    const row = rows.value[0];
    if (!row) return err({ kind: 'unauthenticated' });
    return ok({
      id: row.id as AccountId,
      email: row.email,
      displayName: row.display_name,
      createdAt: row.created_at as Instant,
    });
  },
  updateDisplayName({ displayName }, opts) {
    return runCommand<Profile, Invalid<'displayName'>>(
      'identity_update_display_name',
      { p_display_name: displayName },
      { ...opts, overwrites: overwrites('display_name') },
    );
  },
  async getHealthConsents() {
    const rows = await query<ConsentRow>('identity_health_consents', 'id, text_version, given_at, withdrawn_at');
    if (!rows.ok) {
      return err(readError(rows.error));
    }
    return ok(
      rows.value.map((row) => ({
        id: row.id as Uuid,
        textVersion: row.text_version,
        givenAt: row.given_at as Instant,
        withdrawnAt: row.withdrawn_at as Instant | null,
      })),
    );
  },
  giveHealthConsent(opts) {
    // A consent is never resent on its own (the person may choose "Nu acum" next): no device record, the retry is theirs.
    return retryCommand<HealthConsent, Invalid<'textVersion'>>(
      'identity_give_health_consent',
      { p_text_version: HEALTH_CONSENT_VERSION },
      opts.operationId,
    );
  },
  withdrawHealthConsent(opts) {
    return runCommand<HealthConsent, NotFound>('identity_withdraw_health_consent', {}, opts);
  },
  async isAdmin() {
    const outcome = await callFunction('identity_is_admin', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: { isAdmin?: boolean } };
    return body.ok === true ? ok(body.value?.isAdmin === true) : err({ kind: 'unauthenticated' });
  },
  async getAppSettings() {
    const rows = await query<SettingRow>('identity_app_settings', 'key, value, revision');
    if (!rows.ok) {
      return err(readError(rows.error));
    }
    return ok(toAppSettings(rows.value));
  },
  setAppSetting({ key, value, baseRevision }, opts) {
    return runCommand<AppSetting, Denied | Invalid<'key' | 'value' | 'baseRevision'> | StaleRevision<AppSetting>>(
      'admin_set_app_setting',
      { p_key: key, p_value: value, p_base_revision: baseRevision },
      { ...opts, overwrites: overwrites('app_setting', key) },
    );
  },
  async getDashboardLayout({ surface }) {
    const outcome = await callFunction('identity_get_dashboard_layout', { p_surface: surface });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: unknown };
    if (body.ok !== true) return err({ kind: 'unauthenticated' });
    if (body.value === null || body.value === undefined) return ok(null);
    const { toLayoutRecord } = await loadRecord();
    return toLayoutRecord(body.value);
  },
  async setDashboardLayout({ surface, layout, baseRevision }, opts) {
    const saved = await runCommand<unknown, LayoutRefusal | StaleRevision<DashboardLayoutRecord>>(
      'identity_set_dashboard_layout',
      { p_surface: surface, p_layout: layout, p_base_revision: baseRevision },
      { ...opts, overwrites: overwrites('layout', surface) },
    );
    if (!saved.ok && saved.error.kind !== 'stale_revision') return saved;
    const { toLayoutRecord } = await loadRecord();
    if (!saved.ok) {
      // Narrowed above; TypeScript does not carry it across the await.
      if (saved.error.kind !== 'stale_revision') return saved;
      const current = toLayoutRecord(saved.error.current);
      return current.ok ? err({ ...saved.error, current: current.value }) : err(current.error);
    }
    const record = toLayoutRecord(saved.value);
    return record.ok ? record : err(record.error);
  },
  async listNamedLayouts({ surface }) {
    const outcome = await callFunction('identity_list_named_layouts', { p_surface: surface });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: unknown };
    if (body.ok !== true) return err({ kind: 'unauthenticated' });
    const { toNamedLayouts } = await loadRecord();
    return toNamedLayouts(body.value);
  },
  async saveNamedLayout({ surface, name, layout, id, baseRevision }, opts) {
    const saved = await runCommand<unknown, NamedLayoutRefusal>(
      'identity_save_named_layout',
      { p_surface: surface, p_name: name, p_layout: layout, p_id: id, p_base_revision: baseRevision },
      { ...opts, overwrites: overwrites('named_layout', surface, id ?? name) },
    );
    if (!saved.ok) return saved;
    const { toNamedLayout } = await loadRecord();
    const named = toNamedLayout(saved.value);
    return named.ok ? named : err(named.error);
  },
  async deleteNamedLayout({ id }, opts) {
    const gone = await runCommand<unknown, Invalid<'operationId'>>(
      'identity_delete_named_layout',
      { p_id: id },
      { ...opts, overwrites: overwrites('named_layout_delete', id) },
    );
    return gone.ok ? ok(null) : gone;
  },
  async getRecallState() {
    const outcome = await callFunction('identity_get_recall_state', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: { recallDismissedUntil?: string; revision?: number } | null };
    if (body.ok !== true) return err({ kind: 'unauthenticated' });
    const value = body.value;
    if (value === null || value === undefined) return ok(null);
    return ok({ recallDismissedUntil: value.recallDismissedUntil as CivilDate, revision: value.revision ?? 1 });
  },
  dismissRecall({ dismissedOn }, opts) {
    return runCommand<RecallState, Invalid<'dismissedOn'>>(
      'identity_dismiss_recall',
      { p_input: { dismissedOn } },
      { ...opts, overwrites: overwrites('recall') },
    );
  },
  async getNotificationPreferences() {
    const outcome = await callFunction('identity_get_notification_preferences', {});
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok?: boolean; value?: unknown };
    if (body.ok !== true) return err({ kind: 'unauthenticated' });
    const rows = Array.isArray(body.value) ? (body.value as unknown[]) : [];
    return ok(rows.flatMap((row) => toPreference(row) ?? []));
  },
  async saveNotificationPreference({ draft, baseRevision }, opts) {
    const saved = await runCommand<unknown, Invalid<PreferenceField> | StaleRevision<unknown>>(
      'identity_save_notification_preference',
      { p_input: { ...draft, baseRevision } },
      { ...opts, overwrites: overwrites('notification', draft.kind) },
    );
    if (saved.ok) {
      const row = toPreference(saved.value);
      return row ? ok(row) : err({ kind: 'invalid', field: 'kind', code: 'invalid' });
    }
    const refusal = saved.error;
    if (refusal.kind === 'stale_revision') return err({ ...refusal, current: toPreference(refusal.current) });
    return err(refusal);
  },
  async getOnboardingSeen() {
    const rows = await query<{ onboarding_seen_at: string | null }>('identity_profiles', 'onboarding_seen_at');
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    return row ? ok(row.onboarding_seen_at !== null) : err({ kind: 'not_found' });
  },
  markOnboardingSeen(opts) {
    return runCommand<OnboardingSeen, never>('identity_mark_onboarding_seen', {}, opts);
  },
  watchSession(notify) {
    return onSessionChange((session) => notify(session ? toSession(session) : null));
  },
};
