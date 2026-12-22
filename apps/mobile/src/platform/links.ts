// Links that reach the running app (Task 722). One kind is recognized, anything else is ignored:
//  - an invitation link: `<web root>/invitatie#<token>` where the web root is this build's EXPO_PUBLIC_WEB_ORIGIN (never
//    built in). Only the token is handed on, to be held in memory by the invitation screens (UI-D25, D-410).
// A link never signs anyone in: the app signs in by e-mail code, so session tokens in a `reps://` address are not read
// (owner decision, 2026-12-22; any app can open such an address).
// The system hands an https link to the app only when the domain is associated with it (apple-app-site-association,
// assetlinks.json; owner actions after Question 170, docs/runbooks/mobile-build.md). Nothing here logs a URL or a token.
import { readInvitationSecret, type InvitationSecret } from '@reps/domain-consent';
import * as Linking from 'expo-linking';
import { webRoot } from './web-origin.ts';

const INVITATION_PATH = '/invitatie';

/** The token of an invitation link; a malformed token is `{ token: '' }` (the invitation screen then says it is invalid). */
export function invitationSecretOf(url: string, root: string | null = webRoot): InvitationSecret | null {
  if (root === null || !url.startsWith(`${root}${INVITATION_PATH}#`)) return null;
  const read = readInvitationSecret(url, null);
  return read.ok ? read.value : { token: '' };
}

/** A listener with the value that arrived before anyone listened (kept in memory until the first listener takes it). */
function channel<T>() {
  const listeners = new Set<(value: T) => void>();
  let pending: T | null = null;
  return {
    emit(value: T): void {
      if (listeners.size === 0) pending = value;
      else for (const listener of [...listeners]) listener(value);
    },
    listen(listener: (value: T) => void): () => void {
      listeners.add(listener);
      if (pending !== null) {
        const value = pending;
        pending = null;
        listener(value);
      }
      return () => void listeners.delete(listener);
    },
    reset(): void {
      listeners.clear();
      pending = null;
    },
  };
}

const invitations = channel<InvitationSecret>();
/** Calls `listener` with the secret of each invitation link that reaches the app (one that came first is delivered at once). */
export const onInvitationLink = (listener: (secret: InvitationSecret) => void): (() => void) =>
  invitations.listen(listener);

/** One URL that arrived while the app runs. Never throws and never returns anything that holds the URL. */
export function handleIncomingUrl(url: string): void {
  const invitation = invitationSecretOf(url);
  if (invitation) {
    invitations.emit(invitation);
  }
}

/** The URL that opened the app: an invitation link is passed on here. */
export function handleLaunchUrl(url: string | null): void {
  if (url === null) return;
  const invitation = invitationSecretOf(url);
  if (!invitation) return;
  invitations.emit(invitation);
  try {
    Linking.clearInitialURL(); // the fragment must not be read again
  } catch {
    // Nothing to clear.
  }
}

let subscription: { remove(): void } | null = null;

/** Registers the one `url` listener; later calls do nothing. Returns the function that removes it. */
export function startLinkListener(): () => void {
  subscription ??= Linking.addEventListener('url', ({ url }) => handleIncomingUrl(url));
  return stopLinkListener;
}

/** Removes the listener (cleanup, tests). */
export function stopLinkListener(): void {
  subscription?.remove();
  subscription = null;
}

/** Tests only: forgets listeners and a link that arrived early. */
export function resetLinksForTests(): void {
  stopLinkListener();
  invitations.reset();
}
