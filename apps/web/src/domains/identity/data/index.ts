// identity data (C-ID-01..C-ID-06). The auth calls go through the backend door (ADR-007, EN-5); the profile is read
// under row-level security (own row only, BR-047) and renamed by one command (C-PL-01). Screens receive this
// interface; the find-it harness passes an in-memory implementation of the same interface (ui-tests.md §2).
import {
  callFunction,
  currentSession,
  endSession,
  onSessionChange,
  query,
  requestEmailCode,
  storedSession,
  verifyEmailCode,
  type AuthRefusal,
  type BackendSession,
} from '../../../platform/backend/index.ts';
import { runCommand, type CommandError } from '../../../platform/commands/index.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Denied, Invalid, NotFound, StaleRevision, Transport, Unauthenticated } from '../../../shared/errors.ts';
import type { AccountId, OperationId, Uuid } from '../../../shared/ids.ts';
import type { Instant } from '../../../shared/time.ts';
import { HEALTH_CONSENT_VERSION, type HealthConsent } from '../model/consent.ts';
import type {
  AppDefaults,
  AppSetting,
  AppSettingKey,
  AppSettings,
  Profile,
  Session,
  SignInError,
} from '../model/types.ts';
import { FALLBACK_DEFAULTS, MODES, SURFACES } from '../../../platform/appearance/index.ts';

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
  getMyProfile(): Promise<Result<Profile, Unauthenticated | Transport>>;
  /** C-ID-06. */
  updateDisplayName(
    input: { displayName: string | null },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<Result<Profile, CommandError<Invalid<'displayName'>>>>;
  /** C-ID-09. Every health consent record of the account (own rows only, row-level security). */
  getHealthConsents(): Promise<Result<HealthConsent[], Unauthenticated | Transport>>;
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
  getAppSettings(): Promise<Result<AppSettings, Unauthenticated | Transport>>;
  /** C-ID-12. Admin only; a non-admin gets `denied` and nothing is stored. Idempotent by operation id. */
  setAppSetting(
    input: { key: AppSettingKey; value: string; baseRevision: number },
    opts: { operationId: OperationId; accountId: AccountId },
  ): Promise<
    Result<AppSetting, CommandError<Denied | Invalid<'key' | 'value' | 'baseRevision'> | StaleRevision<AppSetting>>>
  >;
  /** Calls `notify(null)` when the session ends without a sign-out from this app (expiry, revocation). */
  watchSession(notify: (session: Session | null) => void): () => void;
}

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
      const e = rows.error;
      return err(e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e);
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
      opts,
    );
  },
  async getHealthConsents() {
    const rows = await query<ConsentRow>('identity_health_consents', 'id, text_version, given_at, withdrawn_at');
    if (!rows.ok) {
      const e = rows.error;
      return err(e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e);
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
    return runCommand<HealthConsent, Invalid<'textVersion'>>(
      'identity_give_health_consent',
      { p_text_version: HEALTH_CONSENT_VERSION },
      opts,
    );
  },
  withdrawHealthConsent(opts) {
    return runCommand<HealthConsent, NotFound>('identity_withdraw_health_consent', {}, opts);
  },
  async isAdmin() {
    const outcome = await callFunction('identity_is_admin', {});
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
    const body = outcome.body as { ok?: boolean; value?: { isAdmin?: boolean } };
    return body.ok === true ? ok(body.value?.isAdmin === true) : err({ kind: 'unauthenticated' });
  },
  async getAppSettings() {
    const rows = await query<SettingRow>('identity_app_settings', 'key, value, revision');
    if (!rows.ok) {
      const e = rows.error;
      return err(e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e);
    }
    return ok(toAppSettings(rows.value));
  },
  setAppSetting({ key, value, baseRevision }, opts) {
    return runCommand<AppSetting, Denied | Invalid<'key' | 'value' | 'baseRevision'> | StaleRevision<AppSetting>>(
      'admin_set_app_setting',
      { p_key: key, p_value: value, p_base_revision: baseRevision },
      opts,
    );
  },
  watchSession(notify) {
    return onSessionChange((session) => notify(session ? toSession(session) : null));
  },
};
