// Links that reach the running app (Tasks 712 and 722; the cold start's sign-in link is read by setup.ts and taken by the
// backend door). Two kinds are recognized, anything else is ignored:
//  - a sign-in link: the app's own `reps://` scheme (empty host, root path) with the session tokens in the fragment. The
//    tokens go to @reps/backend (`acceptSignInLink`, the same adoption as the launch link) and are handled once: the URL is
//    never stored, only a fingerprint to tell a second delivery of it;
//  - an invitation link: `<web root>/invitatie#<token>` where the web root is this build's EXPO_PUBLIC_WEB_ORIGIN (never
//    built in). Only the token is handed on, to be held in memory by the invitation screens (UI-D25, D-410).
// The system hands an https link to the app only when the domain is associated with it (apple-app-site-association,
// assetlinks.json; owner actions after Question 170, docs/runbooks/mobile-build.md). Nothing here logs a URL or a token.
import { acceptSignInLink, type BackendSession } from '@reps/backend';
import { readInvitationSecret, type InvitationSecret } from '@reps/domain-consent';
import { logUnexpected } from '@reps/shared/logger';
import * as Linking from 'expo-linking';
import { parseLaunchUrl } from './launch-url.ts';
import { webRoot } from './web-origin.ts';

const APP_SCHEME = /^reps:\/\//i;
const INVITATION_PATH = '/invitatie';

/** The token of an invitation link; a malformed token is `{ token: '' }` (the invitation screen then says it is invalid). */
export function invitationSecretOf(url: string, root: string | null = webRoot): InvitationSecret | null {
  if (root === null || !url.startsWith(`${root}${INVITATION_PATH}#`)) return null;
  const read = readInvitationSecret(url, null);
  return read.ok ? read.value : { token: '' };
}

/** True for `reps://` or `reps:///` with a fragment and no host or path: the shape of the sign-in redirect. */
export function isSignInLink(url: string): boolean {
  if (!APP_SCHEME.test(url) || url.indexOf('#') === -1) return false;
  const beforeHash = url.slice(0, url.indexOf('#')).split('?')[0] ?? '';
  const rest = beforeHash.slice('reps://'.length);
  return rest === '' || rest === '/';
}

/** A short non-reversible fingerprint (length and FNV-1a), enough to tell a repeated delivery; the URL is not kept. */
function fingerprint(url: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < url.length; i += 1) {
    h = Math.imul(h ^ url.charCodeAt(i), 0x01000193) >>> 0;
  }
  return `${url.length}:${h}`;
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
const signIns = channel<BackendSession>();

/** Calls `listener` with the secret of each invitation link that reaches the app (one that came first is delivered at once). */
export const onInvitationLink = (listener: (secret: InvitationSecret) => void): (() => void) =>
  invitations.listen(listener);

/** Calls `listener` with the session each sign-in link that reaches the running app started. */
export const onSignInLink = (listener: (session: BackendSession) => void): (() => void) => signIns.listen(listener);

let lastSignIn: string | null = null;
let signedInProbe: () => boolean = () => false;

/**
 * Tells the link handler whether an account is signed in. A sign-in link is taken only while nobody is signed in: any app can
 * open a `reps://` address, so a link must never replace a running session with another account's (review of Task 712).
 * Returns the function that removes the probe.
 */
export function setSignedInProbe(probe: () => boolean): () => void {
  signedInProbe = probe;
  return () => {
    if (signedInProbe === probe) signedInProbe = () => false;
  };
}

async function takeSignIn(url: string): Promise<void> {
  if (signedInProbe()) return; // signed in: the link is ignored and its tokens are never adopted
  const seen = fingerprint(url);
  if (seen === lastSignIn) return; // the same link twice is handled once
  lastSignIn = seen;
  try {
    const answered = await acceptSignInLink(parseLaunchUrl(url));
    if (answered?.ok && answered.value) signIns.emit(answered.value);
    else lastSignIn = null; // nothing started (offline, expired, no tokens): the same link may be tried again
  } catch {
    lastSignIn = null;
    logUnexpected({ source: 'platform.links', code: 'sign_in_link_failed' });
  }
}

/** One URL that arrived while the app runs. Never throws and never returns anything that holds the URL. */
export function handleIncomingUrl(url: string): void {
  const invitation = invitationSecretOf(url);
  if (invitation) {
    invitations.emit(invitation);
    return;
  }
  if (isSignInLink(url)) void takeSignIn(url);
}

/** The URL that opened the app: a sign-in link is taken by the door (configureBackend); an invitation link is passed on here. */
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

/** Tests only: forgets listeners, a link that arrived early and the last sign-in. */
export function resetLinksForTests(): void {
  stopLinkListener();
  invitations.reset();
  signIns.reset();
  lastSignIn = null;
  signedInProbe = () => false;
}
