// The invitation secret held across sign-in (UI-D25, RV3-001): in memory and in this tab's session storage, never in a
// path, query, `next`, log or the device's IndexedDB; cleared on accept, decline or sign-out. Also the one-shot note
// that SCR-010 shows its connection banner right after an acceptance (CMP-169).
import type { GrantState, InvitationSecret } from '@reps/domain-consent/model';

const SECRET_KEY = 'reps.invitation';
const ACCEPTED_KEY = 'reps.invitation.accepted';

let memory: InvitationSecret | null = null;
/** True when the last write to session storage failed: only then does memory answer next to a working storage. */
let writeFailed = false;

function session(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function parseSecret(raw: string | null): InvitationSecret | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as { token?: unknown; code?: unknown };
    if (typeof value.token === 'string') return { token: value.token };
    if (typeof value.code === 'string') return { code: value.code };
  } catch {
    // An unreadable value is no secret.
  }
  return null;
}

export function holdSecret(secret: InvitationSecret): void {
  memory = secret;
  writeFailed = false;
  try {
    session()?.setItem(SECRET_KEY, JSON.stringify(secret));
  } catch {
    // Storage unavailable: the secret lives in memory for this page only.
    writeFailed = true;
  }
}

/** The tab's held secret; memory answers where the tab has no session storage or the write to it failed (A4-11). */
export function heldSecret(): InvitationSecret | null {
  const storage = session();
  if (!storage) return memory;
  try {
    return parseSecret(storage.getItem(SECRET_KEY)) ?? (writeFailed ? memory : null);
  } catch {
    return memory;
  }
}

/** Accept, decline or sign-out. */
export function clearHeldInvitation(): void {
  memory = null;
  writeFailed = false;
  try {
    session()?.removeItem(SECRET_KEY);
    session()?.removeItem(ACCEPTED_KEY);
  } catch {
    // Nothing was stored.
  }
}

export type AcceptedNote = { relationshipId: string; trainer: string; workouts: GrantState; nutrition: GrantState };

export function noteAccepted(note: AcceptedNote): void {
  try {
    session()?.setItem(ACCEPTED_KEY, JSON.stringify(note));
  } catch {
    // Without storage the banner is not shown; the connection exists on the server either way.
  }
}

export function acceptedNote(): AcceptedNote | null {
  try {
    const raw = session()?.getItem(ACCEPTED_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<AcceptedNote>;
    return typeof v.relationshipId === 'string' && typeof v.trainer === 'string' && v.workouts && v.nutrition
      ? (v as AcceptedNote)
      : null;
  } catch {
    return null;
  }
}

export function dismissAccepted(): void {
  try {
    session()?.removeItem(ACCEPTED_KEY);
  } catch {
    // Nothing was stored.
  }
}
