// identity types (contracts.md §2.1, F-001). `Session.email` is the address the auth API returns with the session; the
// shell and SCR-002 show it before the profile loads (WP-026 deviation, reported).
import type { Transport } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

export type Profile = { id: AccountId; email: string; displayName: string | null; createdAt: Instant };
/** A wrong code, an expired code and an unknown address are one answer (F-001 E1, TH-003). */
export type SignInError = { kind: 'code_invalid_or_expired' } | { kind: 'rate_limited' } | Transport;
export type Session = { accountId: AccountId; email: string; expiresAt: Instant };
/** `identity_profiles.onboarding_seen_at` once set (Task 479). */
export type OnboardingSeen = { onboardingSeenAt: Instant };

/** The keys of `identity_app_settings` (ADR-031): the admin's defaults and one limit. */
export type AppSettingKey = 'default_surface' | 'default_mode' | 'glass_allowed';
/** One row of `identity_app_settings`; `value` is text and `revision` is the base of the next write (ADR-012). */
export type AppSetting = { key: AppSettingKey; value: string; revision: number };
/** The defaults and the glass limit (the same shape as the platform's appearance defaults). */
export type AppDefaults = {
  mode: 'system' | 'light' | 'dark';
  surface: 'outline' | 'glass' | 'solid';
  glassAllowed: boolean;
};
/** The settings as the app uses them: the defaults and the revision of each key. */
export type AppSettings = { defaults: AppDefaults; revisions: Record<AppSettingKey, number> };
