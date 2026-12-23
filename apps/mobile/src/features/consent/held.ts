// The invitation secret and the one-shot "connected" note, held in memory only (UI-D25, D-410): never in a path, a route
// parameter, storage or a log. The secret lives from the code screen to Accept or Decline; the note from Accept to the
// banner on the connections screen. Both are cleared at sign-out.
import type { GrantState, InvitationError, InvitationPreview, InvitationSecret } from '@reps/domain-consent';

let secret: InvitationSecret | null = null;

export function holdSecret(next: InvitationSecret): void {
  secret = next;
}

export function heldSecret(): InvitationSecret | null {
  return secret;
}

/** What the code screen already read (no second request): the preview, or the error that opens the invitation screen. */
export type Found = { preview: InvitationPreview | null; error: InvitationError | null };
let found: Found | null = null;

export function holdFound(next: Found): void {
  found = next;
}

export function heldFound(): Found | null {
  return found;
}

export type AcceptedNote = { relationshipId: string; trainer: string; workouts: GrantState; nutrition: GrantState };
let note: AcceptedNote | null = null;

export function noteAccepted(next: AcceptedNote): void {
  note = next;
}

export function acceptedNote(): AcceptedNote | null {
  return note;
}

export function dismissAccepted(): void {
  note = null;
}

/** True from a link that arrived signed out until the invitation screen has been left: where sign-in lands. */
let landing = false;

export function holdLanding(): void {
  landing = true;
}

export function landingPending(): boolean {
  return landing;
}

export function clearLanding(): void {
  landing = false;
}

/** The secret and what was read with it, after Accept; the note stays for the banner. */
export function clearHeldSecret(): void {
  secret = null;
  found = null;
}

/** Decline or sign-out. */
export function clearHeldInvitation(): void {
  secret = null;
  found = null;
  note = null;
  landing = false;
}
