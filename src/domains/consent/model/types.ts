// consent types (contracts.md §2.3; F-002, F-020, F-021, F-067). Deviations from §2.3, reported: `PendingInvitation`
// carries `revision` (the base of reissue and cancel, D-431), `expiresAt` and `validity` (D-462, OPEN-305);
// `InvitationError` adds `rate_limited` (D-441 attempt cap); `Connection` adds the issuer's private `clientLabel`
// (D-318, SCR-030 "Clienții mei").
import type { Denied, Invalid, StaleRevision } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import type { Instant } from '../../../shared/time.ts';

/** The journal categories a client shares (BR-027); consent owns the constants. */
export const CATEGORIES = ['workouts', 'nutrition'] as const;
export type Category = (typeof CATEGORIES)[number];
export type GrantState = 'shared' | 'not_shared';

/** The secret of one invitation: the link token from the URL fragment or the typed code (D-319, D-410). */
export type InvitationSecret = { token: string } | { code: string };

export type IssuedInvitation =
  | { invitationId: Uuid; token: string; code: string } // shown once (D-410)
  | { invitationId: Uuid; secretsWithheld: true }; // a replayed receipt: the device reissues

export type InvitationPreview = { trainerDisplayName: string | null; trainerEmail: string; alreadyConnected: boolean };

export type InvitationError =
  | { kind: 'invitation_invalid' }
  | { kind: 'invitation_expired' }
  | { kind: 'own_invitation' }
  | { kind: 'already_connected' }
  | { kind: 'rate_limited' };

export type PendingInvitation = {
  id: Uuid;
  label: string;
  issuedAt: Instant;
  reissueCount: number;
  revision: number;
  /** Seven days after issue (D-462); null for an invitation issued before expiry existed, which never expires. */
  expiresAt: Instant | null;
  /** Derived by the server at read time; an expired invitation stays pending and can be reissued or cancelled. */
  validity: 'valid' | 'expired';
};

export type GrantSummary = { state: GrantState; version: number };

export type Connection = {
  relationshipId: Uuid;
  myPosition: 'client' | 'trainer';
  clientId: AccountId;
  trainerId: AccountId;
  clientName: string | null;
  clientEmail: string;
  /** The issuer's private label (D-318); null on the client side. */
  clientLabel: string | null;
  trainerName: string | null;
  trainerEmail: string;
  acceptedAt: Instant;
  /** Server-confirmed (D-322). */
  grants: Record<Category, GrantSummary>;
};

export type GrantVersion = { id: Uuid; category: Category; version: number; state: GrantState; changedAt: Instant };

/** As `consent_change_grant` answers (consent_core): the current confirmed version and state on a stale base. */
export type GrantStale = { kind: 'stale_revision'; currentVersion: number; currentState: GrantState };
export type GrantChangeError = Denied | GrantStale | Invalid<'category_or_state'> | Invalid<'baseVersion'>;

/** Reissue and cancel errors (C-CO-02, C-CO-03). */
export type InvitationChangeError =
  | { kind: 'not_found' }
  | Invalid<'status'>
  | Invalid<'baseRevision'>
  | StaleRevision<{ status: string }>;

export type AcceptedConnection = { relationshipId: Uuid; workouts: GrantState; nutrition: GrantState };
