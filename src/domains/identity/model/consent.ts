// Health consent (WP-065; F-001 Accounts and sign-in; ADR-028, D-487, D-494). The legal basis for journal data is
// explicit consent (GDPR Art. 9(2)(a)); the server records it and refuses journal writes without it. The client only
// reads the latest record to decide whether the consent step or the withdrawn banner shows (the server stays the
// authority, F-003).
import type { Instant } from '../../../shared/time.ts';
import type { Uuid } from '../../../shared/ids.ts';

/**
 * The consent text version the client shows (SCR-057 copy). It must equal the server's `health_consent_version()`;
 * changing the text changes both, in one pull request with a forward migration (D-494).
 */
export const HEALTH_CONSENT_VERSION = 'ro-2026-12-15b';

export type HealthConsent = { id: Uuid; textVersion: string; givenAt: Instant; withdrawnAt: Instant | null };

/** `none`: never given; `given`: current; `withdrawn`: the latest record was withdrawn. */
export type ConsentStatus = 'none' | 'given' | 'withdrawn';

/** The latest record by `givenAt`; records are never deleted, so the latest one decides the status. */
export function latestConsent(records: ReadonlyArray<HealthConsent>): HealthConsent | null {
  let latest: HealthConsent | null = null;
  for (const record of records) {
    if (!latest || record.givenAt > latest.givenAt) latest = record;
  }
  return latest;
}

export function consentStatus(latest: HealthConsent | null): ConsentStatus {
  if (!latest) return 'none';
  return latest.withdrawnAt === null ? 'given' : 'withdrawn';
}
