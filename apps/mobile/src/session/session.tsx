// The session of the signed-in account (F-001, ADR-007, ADR-011; the native counterpart of ServicesProvider in
// apps/web/src/app/services.tsx). At launch the device's session is restored (C-ID-03: refreshed silently; offline, the
// stored one keeps the account, ADR-010) and the build's minimum version is checked (C-PL-05, D-450). A session that ends
// without a sign-out from this app (expiry, revocation) drops the account and sets `expired`. No global store: the account
// lives in this provider, and signing out drops it, which unmounts every screen holding server data.
import { identityData, type IdentityData, type Session } from '@reps/domain-identity';
import { transferData } from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadedDays } from '../features/food/loaded-days.ts';
import { resendAndKeep } from '../features/transfer/resend.ts';
import { clearImportSession } from '@reps/domain-transfer';
import { checkClientVersion } from '../platform/commands.ts';
import { onSignInLink, setSignedInProbe } from '../platform/links.ts';

export type Account = { id: AccountId; email: string };

export interface SessionApi {
  /** The signed-in account; null when signed out. */
  account: Account | null;
  /** True while the device's session is being restored at launch. */
  restoring: boolean;
  /** This build is older than the server's minimum (C-PL-05): the app shows "Actualizare necesară". */
  updateRequired: boolean;
  /** The session ended without a sign-out from this app (SCR-001 expired-session banner). */
  expired: boolean;
  identity: IdentityData;
  signedIn(session: Session): void;
  /** C-ID-04: ends the session on this device and drops the account. */
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionApi | null>(null);

const toAccount = (session: Session): Account => ({ id: session.accountId, email: session.email });

export function SessionProvider({
  children,
  identity = identityData,
}: {
  children: ReactNode;
  identity?: IdentityData;
}) {
  const [account, setAccount] = useState<Account | null>(null);
  const [restoring, setRestoring] = useState(true);
  const [expired, setExpired] = useState(false);
  const [updateRequired, setUpdateRequired] = useState(false);
  const accountRef = useRef<Account | null>(null);
  const leaving = useRef(false);

  // D-452: the last-loaded food days end with the session (sign-out, or a session that ended elsewhere).
  useEffect(() => {
    if (account === null) loadedDays.clear();
  }, [account]);

  const checkVersion = useCallback(async (): Promise<void> => {
    const checked = await checkClientVersion();
    if (checked.ok && !checked.value.supported) setUpdateRequired(true);
  }, []);

  useEffect(() => {
    let live = true;
    void identity.restoreSession().then((restored) => {
      if (!live) return;
      const session = restored.ok ? restored.value : null;
      if (accountRef.current !== null) {
        setRestoring(false); // a sign-in link started the session while this restore ran: it stays, whatever this answers
        return;
      }
      accountRef.current = session ? toAccount(session) : null;
      setAccount(accountRef.current);
      setRestoring(false);
      if (session) {
        void checkVersion();
        void resendAndKeep(session.accountId); // D-427: pending commands go out once per launch
      }
    });
    return () => {
      live = false;
    };
  }, [identity, checkVersion]);

  useEffect(
    () =>
      identity.watchSession((session) => {
        if (session === null && accountRef.current !== null && !leaving.current) {
          accountRef.current = null;
          clearImportSession();
          setAccount(null);
          setExpired(true);
        }
      }),
    [identity],
  );

  const signedIn = useCallback(
    (session: Session) => {
      setExpired(false);
      accountRef.current = toAccount(session);
      setAccount(accountRef.current);
      void checkVersion();
      void resendAndKeep(session.accountId);
    },
    [checkVersion],
  );

  // A sign-in link that arrives while the app runs (Task 712) and finds nobody signed in has started a session through the
  // door: show it. While an account is signed in the link is ignored before its tokens are adopted (links.ts), so a link
  // from another app can never swap the account; the person signs out first.
  useEffect(() => setSignedInProbe(() => accountRef.current !== null), []);
  useEffect(
    () =>
      onSignInLink((session) => {
        if (accountRef.current !== null) return;
        signedIn(session);
        setRestoring(false);
      }),
    [signedIn],
  );

  const signOut = useCallback(async () => {
    leaving.current = true;
    // Bump the import-session generation first: a resend still in flight must not keep its result after the discards below.
    clearImportSession();
    // G-075, D-453: the import draft and the kept result of a resent import hold journal data and go at an explicit sign-out.
    const leaver = accountRef.current;
    if (leaver) {
      await transferData.discardImportDraft(leaver.id);
      await transferData.discardSentImport(leaver.id);
    }
    try {
      await identity.signOut();
    } finally {
      leaving.current = false;
    }
    accountRef.current = null;
    setExpired(false);
    setUpdateRequired(false);
    setAccount(null);
  }, [identity]);

  const api = useMemo<SessionApi>(
    () => ({ account, restoring, updateRequired, expired, identity, signedIn, signOut }),
    [account, restoring, updateRequired, expired, identity, signedIn, signOut],
  );
  return <SessionContext.Provider value={api}>{children}</SessionContext.Provider>;
}

/** The session state and its actions; only inside the SessionProvider. */
export function useSession(): SessionApi {
  const api = useContext(SessionContext);
  if (api === null) throw new Error('useSession outside SessionProvider');
  return api;
}

/** The signed-in account, for screens that only exist while signed in. */
export function useAccount(): Account {
  const { account } = useSession();
  if (account === null) throw new Error('useAccount while signed out');
  return account;
}
