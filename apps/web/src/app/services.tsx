// What the shell needs from outside: the session, the clock and each domain's `data/` interface. Production restores
// the device's session at launch (C-ID-03) and resends pending commands (D-427); the find-it harness passes an account
// and in-memory `data/` fakes (ui-tests.md §2). No global store (ADR-011): the account lives in this provider, and
// signing out drops it, which unmounts every screen holding server data (T-184).
import { trainingPlaceKey } from '../platform/device-preferences.ts';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';
import { forgetSearches } from '../ui-kit/index.ts';
import type { CoachingData, CoachingQuestionnaire } from '@reps/domain-coaching';
import type { ConsentData } from '@reps/domain-consent';
import type { FoodData, FoodTrainerReads } from '@reps/domain-food';
import type { IdentityData, Session, SignInLinkData } from '@reps/domain-identity';
import type { ActivityServer, StrengthData, StrengthTrainerReads } from '@reps/domain-strength';
import type { TransferData } from '@reps/domain-transfer';
import type { SaveFile } from '../domains/transfer/index.ts';
import { readCache } from '../platform/read-cache/index.ts';
import type { AccountId } from '@reps/shared/ids';
import type { SetupClients } from './setup-clients.ts';
import type { Result } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';

export type Account = { id: AccountId; email: string };

/** Each domain's `data/` interface (production implementation or an in-memory fake with the same type). */
export interface AppData {
  identity: IdentityData;
  /** C-ID-21: a sign-in link of another account, waiting for the user's answer; absent in tests that have none. */
  signInLink?: SignInLinkData;
  food: FoodData;
  consent: ConsentData;
  strength: StrengthData;
  /** The setup wizard's own adapters; absent in production (loaded with the wizard), tests pass fakes. */
  setup?: SetupClients;
  /** SCR-062 Activity (Task 88, ADR-030); absent in production (the route uses the backend adapter, keeping it out of the start chunk, D-481); tests may pass a fake. */
  activity?: ActivityServer;
  /** The import wizard's and the workout export's `data/` (F-023, F-060; G-071, G-038). */
  transfer: TransferData;
  /** Notes, comments and preparation notes (F-022, F-068, F-069; G-054). */
  coaching: CoachingData;
  /** The recurring questionnaire (F-073, Task 461); absent in tests that do not exercise it. */
  questionnaire?: CoachingQuestionnaire;
  /** The trainer's reads of a client's workouts and food day (C-ST-12, C-ST-13, C-FO-08; G-054). */
  strengthTrainer: StrengthTrainerReads;
  foodTrainer: FoodTrainerReads;
  /** The device's zone for the strength screens; absent in production (read from the device), fixed by tests (D-334). */
  zone?: IanaZone;
  /** SCR-055: where the export file goes; absent in production (a download), captured by tests. */
  saveFile?: SaveFile;
  /** C-PL-05 (D-450): after sign-in, is this build supported? Absent in tests that do not exercise it. */
  checkClientVersion?: () => Promise<Result<{ supported: boolean }, { kind: string }>>;
  /** D-427: at launch, resend the account's pending commands with their stored ids. */
  resendPending: (accountId: AccountId) => Promise<unknown>;
}

/**
 * What one domain does as the session changes. The provider calls each in the order given; production's are in
 * production-services.ts, a find-it test gives those of the domains it covers.
 */
export interface SessionHooks {
  /** The account became null after someone was signed in, however the session ended. */
  sessionDropped?: () => void;
  /** There is no account (each time it becomes null, and at a launch without one). */
  noAccount?: () => void;
  /** The device's session was restored at launch; `accountId` is null when there is none. */
  restored?: (restored: { accountId: AccountId | null; readOk: boolean }, data: AppData, live: () => boolean) => void;
  signedIn?: (accountId: AccountId, data: AppData) => void;
  /** A sign-out starts: before anything else of it. */
  signingOut?: () => void;
  /** Before the session ends: what of the leaving account's must go from the device. */
  beforeSignOut?: (accountId: AccountId, data: AppData) => Promise<void>;
  /** The sign-out is done, in the same update as the caller's navigation. */
  signedOut?: () => void;
}

export interface AppServices {
  /** The signed-in account, null when signed out; `undefined` restores the device's session at launch. */
  account?: Account | null;
  /** The clock; tests fix it (ADR-013). */
  now: () => Instant;
  data: AppData;
  hooks?: ReadonlyArray<SessionHooks>;
}

const NO_HOOKS: ReadonlyArray<SessionHooks> = [];

/** The value screens read: the session state and the actions that change it. */
export interface SessionServices {
  account: Account | null;
  /** True while the device's session is being restored at launch. */
  restoring: boolean;
  /** C-PL-05 (D-450): this build is older than the server's minimum; the shell shows "Update required". */
  updateRequired: boolean;
  /** The session ended without a sign-out from this app (SCR-001 Expired session banner). */
  expired: boolean;
  now: () => Instant;
  data: AppData;
  signedIn: (session: Session) => void;
  /** C-ID-04: ends the session on this device, drops the account, then runs `after` in the same update (navigation). */
  signOut: (after?: () => void) => Promise<void>;
  /**
   * The server answered `unauthenticated` (SM-3 row 18, D-486): as when the auth client reports the end, the account is
   * dropped and SCR-001 shows the expired banner; the stale session is removed from this device. Nothing else is
   * removed (the workout draft and the import draft stay, unlike `signOut`).
   */
  sessionEnded: () => void;
}

const ServicesContext = createContext<SessionServices>({
  account: null,
  restoring: false,
  updateRequired: false,
  expired: false,
  now: () => new Date().toISOString() as Instant,
  // Outside a provider there is no data: every screen that reads it sits inside one.
  data: {} as AppData,
  signedIn: () => undefined,
  signOut: async () => undefined,
  sessionEnded: () => undefined,
});

const toAccount = (session: Session): Account => ({ id: session.accountId, email: session.email });

export function ServicesProvider({ value, children }: { value: AppServices; children: ReactNode }): ReactElement {
  const restore = value.account === undefined;
  const hooks = value.hooks ?? NO_HOOKS;
  const [account, setAccount] = useState<Account | null>(value.account ?? null);
  const [restoring, setRestoring] = useState(restore);
  const [expired, setExpired] = useState(false);
  const [updateRequired, setUpdateRequired] = useState(false);
  const accountRef = useRef(account);
  const leaving = useRef(false);
  const wasSignedIn = useRef(false);
  useEffect(() => {
    accountRef.current = account;
    // The invitation secret and the connected note end with a signed-in session, however it ends (P2-03); a secret
    // captured while signed out stays held until sign-in.
    if (account === null && wasSignedIn.current) for (const hook of hooks) hook.sessionDropped?.();
    wasSignedIn.current = account !== null;
    // G-028: the last-loaded copies end with the session (sign-out, or a session that ended elsewhere).
    if (account === null) {
      readCache.clear();
      for (const hook of hooks) hook.noAccount?.();
      forgetSearches();
    }
  }, [account, hooks]);
  useEffect(() => () => readCache.clear(), []); // the copies never outlive the app that loaded them
  const data = value.data;
  const { identity, resendPending, checkClientVersion: checkVersion } = data;

  useEffect(() => {
    if (!restore) return;
    let live = true;
    void identity.restoreSession().then((restored) => {
      if (!live) return;
      const session = restored.ok ? restored.value : null;
      setAccount(session ? toAccount(session) : null);
      setRestoring(false);
      const accountId = session ? session.accountId : null;
      for (const hook of hooks) hook.restored?.({ accountId, readOk: restored.ok }, data, () => live);
      if (!session) return;
      // C-PL-05: the version check comes first; an unsupported build sends no command, so nothing is resent.
      void (checkVersion ? checkVersion() : Promise.resolve(null)).then((checked) => {
        if (!live) return;
        if (checked?.ok && !checked.value.supported) setUpdateRequired(true);
        else void resendPending(session.accountId);
      });
    });
    return () => {
      live = false;
    };
  }, [restore, identity, resendPending, checkVersion, data, hooks]);

  const signedIn = useCallback(
    (session: Session) => {
      setExpired(false);
      accountRef.current = toAccount(session);
      setAccount(accountRef.current);
      for (const hook of hooks) hook.signedIn?.(session.accountId, data);
      // D-427, C-PL-05: the version check first; then what this account left pending goes out.
      void (checkVersion ? checkVersion() : Promise.resolve(null)).then((checked) => {
        if (checked?.ok && !checked.value.supported) setUpdateRequired(true);
        // Not for an account that left while the version check ran.
        else if (accountRef.current?.id === session.accountId) void resendPending(session.accountId);
      });
    },
    [checkVersion, resendPending, data, hooks],
  );
  useEffect(
    () =>
      identity.watchSession((session) => {
        if (accountRef.current === null || leaving.current) return;
        if (session !== null && session.accountId === accountRef.current.id) return;
        // Dropped and flushed first, so every screen holding the old account's data unmounts before another account
        // (signed in from another tab) is adopted (P2-02).
        accountRef.current = null;
        flushSync(() => setAccount(null));
        if (session === null) setExpired(true);
        else signedIn(session);
      }),
    [identity, signedIn],
  );
  const signOut = useCallback(
    async (after?: () => void) => {
      leaving.current = true;
      for (const hook of hooks) hook.signingOut?.();
      const leaver = accountRef.current;
      if (leaver) {
        for (const hook of hooks) await hook.beforeSignOut?.(leaver.id, data);
        if (__FEATURE_F_052__) {
          try {
            window.localStorage.removeItem(trainingPlaceKey(leaver.id));
          } catch {
            // Storage unavailable: nothing was stored.
          }
        }
      }
      await identity.signOut();
      leaving.current = false;
      accountRef.current = null;
      setExpired(false);
      setUpdateRequired(false);
      setAccount(null);
      for (const hook of hooks) hook.signedOut?.();
      after?.();
    },
    [identity, data, hooks],
  );

  const sessionEnded = useCallback(() => {
    if (accountRef.current === null) return;
    leaving.current = true;
    void identity.signOut().finally(() => {
      leaving.current = false;
    });
    accountRef.current = null;
    setAccount(null);
    setExpired(true);
  }, [identity]);

  const services = useMemo<SessionServices>(
    () => ({
      account,
      restoring,
      updateRequired,
      expired,
      now: value.now,
      data: value.data,
      signedIn,
      signOut,
      sessionEnded,
    }),
    [account, restoring, updateRequired, expired, value.now, value.data, signedIn, signOut, sessionEnded],
  );
  return <ServicesContext.Provider value={services}>{children}</ServicesContext.Provider>;
}

export function useServices(): SessionServices {
  return useContext(ServicesContext);
}

const subscribeOnline = (notify: () => void) => {
  window.addEventListener('online', notify);
  window.addEventListener('offline', notify);
  return () => {
    window.removeEventListener('online', notify);
    window.removeEventListener('offline', notify);
  };
};

/** `navigator.onLine`, kept current by the browser's online and offline events (navigation.md §10). */
export function useOnlineStatus(): boolean {
  return useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
}
