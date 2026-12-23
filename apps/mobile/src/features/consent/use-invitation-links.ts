// An invitation link that reaches the app (Task 722, Question 176): the platform hands over the token (platform/links.ts);
// it is held in memory only (held.ts, UI-D25, D-410: no route parameter, storage or log) and the invitation screen opens
// from it, so Accept and Decline behave as with a typed code. Signed out, the secret waits in memory and the screen opens
// once the person has signed in. The same token already held is not opened again.
import type { InvitationSecret } from '@reps/domain-consent';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { onInvitationLink } from '../../platform/links.ts';
import { clearHeldInvitation, heldSecret, holdFound, holdLanding, holdSecret } from './held.ts';

const sameSecret = (a: InvitationSecret | null, b: InvitationSecret): boolean =>
  a !== null && JSON.stringify(a) === JSON.stringify(b);

/** Holds each arriving invitation secret and opens the invitation screen for it; `signedIn` is true with an account. */
export function useInvitationLinks(signedIn: boolean): void {
  const router = useRouter();
  const signedInRef = useRef(false);
  const waiting = useRef(false);

  useEffect(() => {
    signedInRef.current = signedIn;
    if (signedIn && waiting.current) {
      waiting.current = false;
      router.replace('/invitation');
    }
  }, [signedIn, router]);

  useEffect(
    () =>
      onInvitationLink((secret) => {
        if (sameSecret(heldSecret(), secret)) return;
        clearHeldInvitation();
        holdSecret(secret);
        // A malformed token is shown as an invalid invitation, with no request made for it (the web does the same).
        if ('token' in secret && secret.token === '')
          holdFound({ preview: null, error: { kind: 'invitation_invalid' } });
        if (signedInRef.current) router.replace('/invitation');
        else {
          waiting.current = true;
          holdLanding();
        }
      }),
    [router],
  );
}
