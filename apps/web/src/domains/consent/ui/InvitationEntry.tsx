// RT-24 / RT-25 `/invitatie` (navigation.md §8, UI-D25, RV3-001): the fragment is read once on load into memory and the
// tab session, and removed from the address bar with `history.replaceState`; signed out, the visitor goes to sign-in
// with `next=/invitatie` (never the token) and no invitation request is made; signed in, SCR-032 opens from the held
// secret, or SCR-031 asks for a code when none is held.
import { useEffect, useState, type ReactElement } from 'react';
import type { AccountId } from '@reps/shared/ids';
import type { ConsentData } from '@reps/domain-consent/data';
import { type AcceptedConnection, type InvitationSecret, readInvitationSecret } from '@reps/domain-consent/model';
import { clearHeldInvitation, heldSecret, holdSecret, noteAccepted } from './held.ts';
import { InvitationCodeScreen, type Found } from './InvitationCodeScreen.tsx';
import { InvitationScreen } from './InvitationScreen.tsx';

export interface InvitationEntryProps {
  data: ConsentData;
  /** Null when signed out. */
  accountId: AccountId | null;
  /** Signed out: go to sign-in with `next=/invitatie` (the shell builds it; no secret in it). */
  onSignInNeeded: () => void;
  /** After Accept (SCR-010 with the connection banner). */
  onAccepted: (relationshipId: string) => void;
  /** After Decline (SCR-010 with a toast); nothing was sent. */
  onDeclined: () => void;
  sharingHrefFor: (trainerEmail: string) => Promise<string | null>;
  connectionsHref: string;
}

const MALFORMED: InvitationSecret = { token: '' };

/** Reads the fragment of the current address once; a malformed fragment is held as an invalid secret. */
function takeFragment(): InvitationSecret | null {
  const { href, hash } = window.location;
  if (hash.length <= 1) return heldSecret();
  const read = readInvitationSecret(href, null);
  const secret = read.ok ? read.value : MALFORMED;
  holdSecret(secret);
  return secret;
}

export function InvitationEntry(props: InvitationEntryProps): ReactElement | null {
  const { accountId, onSignInNeeded } = props;
  const [secret, setSecret] = useState<InvitationSecret | null>(takeFragment);
  const [found, setFound] = useState<Found | null>(null);

  useEffect(() => {
    if (window.location.hash) {
      const { pathname, search } = window.location;
      window.history.replaceState(window.history.state, '', `${pathname}${search}`);
    }
  }, []);

  useEffect(() => {
    if (!accountId) onSignInNeeded();
  }, [accountId, onSignInNeeded]);

  if (!accountId) return null;

  const onAccepted = (accepted: AcceptedConnection, trainer: string) => {
    clearHeldInvitation();
    noteAccepted({ ...accepted, trainer });
    props.onAccepted(accepted.relationshipId);
  };
  const onDeclined = () => {
    clearHeldInvitation();
    props.onDeclined();
  };

  const onEnterCode = () => {
    clearHeldInvitation();
    setFound(null);
    setSecret(null);
  };

  if (!secret) {
    return (
      <InvitationCodeScreen
        data={props.data}
        onFound={(f) => {
          holdSecret(f.secret);
          setFound(f);
          setSecret(f.secret);
        }}
      />
    );
  }
  const invalidFragment = 'token' in secret && secret.token === '';
  return (
    <InvitationScreen
      data={props.data}
      accountId={accountId}
      secret={secret}
      {...(invalidFragment
        ? { initial: { preview: null, error: { kind: 'invitation_invalid' } } }
        : found
          ? { initial: { preview: found.preview, error: found.error } }
          : {})}
      onAccepted={onAccepted}
      onDeclined={onDeclined}
      onUnusable={clearHeldInvitation}
      onEnterCode={onEnterCode}
      sharingHrefFor={props.sharingHrefFor}
      connectionsHref={props.connectionsHref}
    />
  );
}
