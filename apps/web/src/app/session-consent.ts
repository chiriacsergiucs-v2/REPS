// What consent does as the session changes (services.tsx `SessionHooks`).
import { clearHeldInvitation, dismissAccepted } from '../domains/consent/widgets.ts';
import type { SessionHooks } from './services.tsx';

export const consentSession: SessionHooks = {
  // The invitation secret and the connected note end with a signed-in session, however it ends (P2-03); a secret
  // captured while signed out stays held until sign-in.
  sessionDropped: () => {
    if (__FEATURE_F_020__) clearHeldInvitation();
  },
  // Ended while the page was closed: the tab's connected note names the trainer (P2-03).
  restored: ({ accountId, readOk }) => {
    if (__FEATURE_F_020__ && !accountId && readOk) dismissAccepted();
  },
  signedOut: () => {
    if (__FEATURE_F_020__) clearHeldInvitation();
  },
};
