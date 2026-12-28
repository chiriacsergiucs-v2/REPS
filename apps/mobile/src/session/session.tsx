// The session of the signed-in account (F-001, ADR-007, ADR-011; the native counterpart of ServicesProvider in
// apps/web/src/app/services.tsx). At launch the device's session is restored (C-ID-03: refreshed silently; offline, the
// stored one keeps the account, ADR-010) and the build's minimum version is checked (C-PL-05, D-450) before any pending
// command is resent. Another account's import records leave the device at launch (G-133, D-472). A session that ends
// without a sign-out from this app (expiry, revocation, an `unauthenticated` answer) drops the account and sets `expired`.
// Sign-in is by e-mail code only: no link signs anyone in (owner decision, 2026-12-22). No global store: the account
// lives in this provider, and signing out drops it, which unmounts every screen holding server data.
import { foodReferenceReads } from '@reps/domain-food';
import { identityData, type IdentityData, type Session } from '@reps/domain-identity';
import { clearImportSession, restoreSentImport, transferData } from '@reps/domain-transfer';
import type { AccountId } from '@reps/shared/ids';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadedDays } from '../features/food/loaded-days.ts';
import { setSessionEndedHandler } from '../features/routes.ts';
import { resendAndKeep } from '../features/transfer/resend.ts';
import { cancelRestEndNotification } from '../platform/rest-alerts.ts';
import { checkClientVersion } from '../platform/commands.ts';
import { clearExportedCsvFiles } from '../platform/files.ts';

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

  /** False for a build older than the server's minimum, which sends no command (C-PL-05). */
  const checkVersion = useCallback(async (): Promise<boolean> => {
    const checked = await checkClientVersion();
    if (!checked.ok || checked.value.supported) return true;
    setUpdateRequired(true);
    return false;
  }, []);

  /** D-427: pending commands go out once per launch and sign-in, and only from a supported build. */
  const resendWhenSupported = useCallback(
    (accountId: AccountId) => {
      void checkVersion().then((supported) => {
        // Not for an account that left while the version check ran.
        if (supported && accountRef.current?.id === accountId) void resendAndKeep(accountId);
      });
    },
    [checkVersion],
  );

  useEffect(() => {
    let live = true;
    void identity.restoreSession().then((restored) => {
      if (!live) return;
      const session = restored.ok ? restored.value : null;
      accountRef.current = session ? toAccount(session) : null;
      setAccount(accountRef.current);
      setRestoring(false);
      // G-133 (D-472): import records of an account that is no longer signed in go; the signed-in account's kept result
      // of a resent import is shown again until it has been seen.
      void transferData.purgeImportRecordsExcept(session ? session.accountId : null);
      // Expired while the app was closed: the exported journal files of that account leave the cache too.
      if (restored.ok && !session) clearExportedCsvFiles();
      if (!session) return;
      void transferData.readSentImport(session.accountId).then((kept) => {
        if (live && kept.ok && kept.value) restoreSentImport(kept.value);
      });
      resendWhenSupported(session.accountId);
    });
    return () => {
      live = false;
    };
  }, [identity, resendWhenSupported]);

  /** The session ended elsewhere: the account and what was held for it go; the drafts on the device stay (D-453). */
  const dropExpired = useCallback(() => {
    accountRef.current = null;
    clearImportSession();
    clearExportedCsvFiles(); // the exported journal files hold the leaver's data
    void cancelRestEndNotification();
    loadedDays.clear();
    setAccount(null);
    setExpired(true);
  }, []);

  useEffect(
    () =>
      identity.watchSession((session) => {
        if (session === null && accountRef.current !== null && !leaving.current) dropExpired();
      }),
    [identity, dropExpired],
  );

  // A screen met `unauthenticated` (SM-3 row 18, D-486): the stale session leaves the device, as on the web.
  const sessionEnded = useCallback(() => {
    if (accountRef.current === null) return;
    leaving.current = true;
    void identity.signOut().finally(() => {
      leaving.current = false;
    });
    dropExpired();
  }, [identity, dropExpired]);
  useEffect(() => setSessionEndedHandler(sessionEnded), [sessionEnded]);

  const signedIn = useCallback(
    (session: Session) => {
      setExpired(false);
      accountRef.current = toAccount(session);
      setAccount(accountRef.current);
      // G-133 (D-472): an account that expired earlier in this run leaves no import records to the next one.
      void transferData.purgeImportRecordsExcept(session.accountId);
      resendWhenSupported(session.accountId);
    },
    [resendWhenSupported],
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
      await foodReferenceReads.forgetProfile(leaver.id); // age and sex leave the device (Task 933)
    }
    clearExportedCsvFiles(); // the exported journal files hold the leaver's data
    await cancelRestEndNotification();
    try {
      await identity.signOut();
    } finally {
      leaving.current = false;
    }
    accountRef.current = null;
    loadedDays.clear();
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
