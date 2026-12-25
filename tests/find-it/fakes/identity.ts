// In-memory identity `data/` (ui-tests.md §2 rule 1): the same IdentityData interface as production, with a code
// "mailbox" so a find-it test can type the code that was "sent". A wrong code and an unknown address give the same
// answer, as the auth API does (F-001 E1).
import type {
  DashboardLayoutRecord,
  HealthConsent,
  IdentityData,
  NamedLayout,
  NotificationPreference,
  Profile,
  RecallState,
  Session,
} from '../../../apps/web/src/domains/identity/index.ts';
import type { Surface } from '@reps/shared/dashboard';
import { err, ok } from '@reps/shared/result';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate, type Instant } from '@reps/shared/time';

export const GOOD_CODE = '246810';

export interface FakeIdentity extends IdentityData {
  /** Calls in order, without payloads. */
  calls: string[];
  /** The session the fake currently holds (null when signed out). */
  session: Session | null;
  /** Ends the session as the server would on expiry or revocation. */
  expire(): void;
  /** The account's health consent records (C-ID-09); the latest decides the status. */
  consents: HealthConsent[];
  /** The stored dashboard layouts (C-ID-13, C-ID-14); a test may set one to stand for another device's save. */
  layouts: Partial<Record<Surface, DashboardLayoutRecord>>;
  /** Each save sent, with its base revision. */
  layoutSaves: { surface: Surface; baseRevision: number | null }[];
  /** The named layouts (C-ID-23 to C-ID-25). */
  named: NamedLayout[];
  /** The recall sheet's dismissal state (C-ID-15, C-ID-16); dismissed far ahead by default so other screens are not covered by the sheet. */
  recall: RecallState | null;
  /** The `dismissedOn` of each dismissal sent. */
  recallDismissals: CivilDate[];
  /** The stored notification preferences (C-ID-19, C-ID-20), one per kind. */
  preferences: NotificationPreference[];
}

export interface FakeIdentityOptions {
  /** The session found on the device at launch (C-ID-03). */
  stored?: Session | null;
  /** Every request answers `offline` (navigator reports no connection). */
  offline?: boolean;
  /** `requestSignInCode` answers `rate_limited`. */
  rateLimited?: boolean;
  /** The account an address signs in to, when a test needs a known one (default: derived from the address). */
  accounts?: Readonly<Record<string, AccountId>>;
  /**
   * The account's health consent at the start (WP-065): `given` by default, so screens behind the consent gate open as
   * they do for an account past the consent step; `none` never given; `withdrawn` given, then withdrawn.
   */
  consent?: 'none' | 'given' | 'withdrawn';
}

const GIVEN_AT = '2026-12-01T09:00:00.000Z' as Instant;

function consentRecord(withdrawnAt: Instant | null, givenAt: Instant = GIVEN_AT): HealthConsent {
  return { id: crypto.randomUUID() as Uuid, textVersion: 'ro-2026-12-24', givenAt, withdrawnAt };
}

const idFor = (email: string): AccountId =>
  `00000000-0000-4000-8000-${[...email]
    .reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1e12, 7)
    .toString()
    .padStart(12, '0')}` as AccountId;

export function fakeIdentity(options: FakeIdentityOptions = {}): FakeIdentity {
  const listeners = new Set<(session: Session | null) => void>();
  const fake: FakeIdentity = {
    calls: [],
    session: options.stored ?? null,
    consents:
      options.consent === 'none'
        ? []
        : [consentRecord(options.consent === 'withdrawn' ? ('2026-12-05T09:00:00.000Z' as Instant) : null)],
    layouts: {},
    layoutSaves: [],
    named: [],
    recall: { recallDismissedUntil: '2099-01-01' as CivilDate, revision: 1 },
    recallDismissals: [],
    preferences: [],
    expire() {
      fake.session = null;
      for (const notify of listeners) notify(null);
    },
    async isAdmin() {
      fake.calls.push('isAdmin');
      return ok(false);
    },
    async getAppSettings() {
      fake.calls.push('getAppSettings');
      return ok({
        defaults: { mode: 'system', surface: 'glass', glassAllowed: true },
        revisions: { default_mode: 1, default_surface: 1, glass_allowed: 1 },
      });
    },
    async setAppSetting() {
      fake.calls.push('setAppSetting');
      return err({ kind: 'denied' });
    },
    async listNamedLayouts({ surface }) {
      fake.calls.push('listNamedLayouts');
      if (options.offline) return err({ kind: 'offline' });
      return ok(fake.named.filter((n) => n.surface === surface).sort((a, b) => a.name.localeCompare(b.name, 'ro')));
    },
    async saveNamedLayout({ surface, name, layout, id }) {
      fake.calls.push('saveNamedLayout');
      if (options.offline) return err({ kind: 'offline' });
      const trimmed = name.trim();
      const taken = fake.named.some(
        (n) => n.id !== id && n.surface === surface && n.name.toLowerCase() === trimmed.toLowerCase(),
      );
      if (taken) return err({ kind: 'invalid', field: 'name', code: 'duplicate' });
      const old = fake.named.find((n) => n.id === id);
      const record: NamedLayout = {
        id: old?.id ?? (`00000000-0000-4000-8000-0000000000${fake.named.length + 10}` as Uuid),
        surface,
        name: trimmed,
        layout,
        revision: (old?.revision ?? 0) + 1,
        updatedAt: new Date().toISOString() as Instant,
      };
      fake.named = [...fake.named.filter((n) => n.id !== record.id), record];
      return ok(record);
    },
    async deleteNamedLayout({ id }) {
      fake.calls.push('deleteNamedLayout');
      if (options.offline) return err({ kind: 'offline' });
      fake.named = fake.named.filter((n) => n.id !== id);
      return ok(null);
    },
    async getDashboardLayout({ surface }) {
      fake.calls.push('getDashboardLayout');
      if (options.offline) return err({ kind: 'offline' });
      return ok(fake.layouts[surface] ?? null);
    },
    async setDashboardLayout({ surface, layout, baseRevision }) {
      fake.calls.push('setDashboardLayout');
      fake.layoutSaves.push({ surface, baseRevision });
      if (options.offline) return err({ kind: 'offline' });
      const current = fake.layouts[surface];
      if (current && current.revision !== baseRevision)
        return err({ kind: 'stale_revision', currentRevision: current.revision, current });
      if (!current && baseRevision !== null) return err({ kind: 'invalid', field: 'baseRevision', code: 'no_row' });
      const record: DashboardLayoutRecord = {
        surface,
        layout,
        revision: (current?.revision ?? 0) + 1,
        updatedAt: '2026-12-08T10:00:00.000Z' as Instant,
      };
      fake.layouts[surface] = record;
      return ok(record);
    },
    async getRecallState() {
      fake.calls.push('getRecallState');
      if (options.offline) return err({ kind: 'offline' });
      return ok(fake.recall);
    },
    async getNotificationPreferences() {
      fake.calls.push('getNotificationPreferences');
      if (options.offline) return err({ kind: 'offline' });
      return ok([...fake.preferences]);
    },
    async saveNotificationPreference({ draft, baseRevision }) {
      fake.calls.push('saveNotificationPreference');
      if (options.offline) return err({ kind: 'offline' });
      const current = fake.preferences.find((p) => p.kind === draft.kind) ?? null;
      if ((current?.revision ?? 0) !== baseRevision) {
        return err({ kind: 'stale_revision', currentRevision: current?.revision ?? 0, current });
      }
      const saved: NotificationPreference = { ...draft, revision: baseRevision + 1 };
      fake.preferences = [...fake.preferences.filter((p) => p.kind !== draft.kind), saved];
      return ok(saved);
    },
    async dismissRecall({ dismissedOn }) {
      fake.calls.push('dismissRecall');
      fake.recallDismissals.push(dismissedOn);
      if (options.offline) return err({ kind: 'offline' });
      fake.recall = {
        recallDismissedUntil: addDays(dismissedOn, 30),
        revision: (fake.recall?.revision ?? 0) + 1,
      };
      return ok(fake.recall);
    },
    async markOnboardingSeen() {
      fake.calls.push('markOnboardingSeen');
      if (options.offline) return err({ kind: 'offline' });
      return ok({ onboardingSeenAt: '2027-01-07T10:00:00.000Z' as Instant });
    },
    async requestSignInCode() {
      fake.calls.push('requestSignInCode');
      if (options.offline) return err({ kind: 'offline' });
      if (options.rateLimited) return err({ kind: 'rate_limited' });
      return ok(undefined);
    },
    async verifySignInCode({ email, code }) {
      fake.calls.push('verifySignInCode');
      if (options.offline) return err({ kind: 'offline' });
      if (code !== GOOD_CODE) return err({ kind: 'code_invalid_or_expired' });
      fake.session = {
        accountId: options.accounts?.[email] ?? idFor(email),
        email,
        expiresAt: '2027-01-07T10:00:00.000Z' as Instant,
      };
      return ok(fake.session);
    },
    async restoreSession() {
      fake.calls.push('restoreSession');
      return ok(fake.session);
    },
    async signOut() {
      fake.calls.push('signOut');
      fake.session = null;
      for (const notify of listeners) notify(null);
    },
    async getMyProfile() {
      fake.calls.push('getMyProfile');
      if (!fake.session) return err({ kind: 'unauthenticated' });
      const profile: Profile = {
        id: fake.session.accountId,
        email: fake.session.email,
        displayName: null,
        createdAt: '2026-12-08T10:00:00.000Z' as Instant,
      };
      return ok(profile);
    },
    async updateDisplayName() {
      fake.calls.push('updateDisplayName');
      return err({ kind: 'offline' });
    },
    async getHealthConsents() {
      fake.calls.push('getHealthConsents');
      if (options.offline) return err({ kind: 'offline' });
      return ok([...fake.consents]);
    },
    async giveHealthConsent() {
      fake.calls.push('giveHealthConsent');
      if (options.offline) return err({ kind: 'offline' });
      const current = fake.consents.find((c) => c.withdrawnAt === null);
      if (current) return ok(current);
      const record = consentRecord(null, '2026-12-08T10:00:00.000Z' as Instant);
      fake.consents.push(record);
      return ok(record);
    },
    async withdrawHealthConsent() {
      fake.calls.push('withdrawHealthConsent');
      if (options.offline) return err({ kind: 'offline' });
      const current = fake.consents.find((c) => c.withdrawnAt === null);
      if (!current) return err({ kind: 'not_found' });
      current.withdrawnAt = '2026-12-08T10:00:00.000Z' as Instant;
      return ok({ ...current });
    },
    watchSession(notify) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
  };
  return fake;
}
