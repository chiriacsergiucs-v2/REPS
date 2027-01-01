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
import {
  coachingData,
  coachingQuestionnaire,
  type CoachingData,
  type CoachingQuestionnaire,
} from '@reps/domain-coaching';
import { consentData, type ConsentData } from '@reps/domain-consent';
import { clearHeldInvitation, dismissAccepted } from '../domains/consent/widgets.ts';
import {
  foodData,
  foodReferenceReads,
  foodTrainerReads,
  type FoodData,
  type FoodTrainerReads,
} from '@reps/domain-food';
import {
  identityData,
  signInLinkData,
  type IdentityData,
  type Session,
  type SignInLinkData,
} from '@reps/domain-identity';
import {
  strengthData,
  type ActivityServer,
  strengthTrainerReads,
  type StrengthData,
  type StrengthTrainerReads,
} from '@reps/domain-strength';
import {
  clearImportSession,
  importSessionGeneration,
  keepResentImports,
  restoreSentImport,
  transferData,
  type TransferData,
} from '@reps/domain-transfer';
import type { SaveFile } from '../domains/transfer/index.ts';
import { checkClientVersion, resendPendingCommands, type Send } from '@reps/backend';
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

export interface AppServices {
  /** The signed-in account, null when signed out; `undefined` restores the device's session at launch. */
  account?: Account | null;
  /** The clock; tests fix it (ADR-013). */
  now: () => Instant;
  data: AppData;
}

/**
 * D-427 at launch: resends the account's pending commands. G-075: an import resent and answered shows its result on
 * SCR-054 (held in memory), and its same-device draft is done with.
 */
export async function resendAndKeep(accountId: AccountId, send?: Send): Promise<unknown> {
  const generation = importSessionGeneration();
  const report = await resendPendingCommands(accountId, send);
  // Signed out while the resend was in flight: the account that left keeps nothing in memory or on the device.
  if (report.ok && generation === importSessionGeneration())
    keepResentImports(transferData, accountId, report.value.answers);
  return report;
}

export const defaultData: AppData = {
  identity: identityData,
  signInLink: signInLinkData,
  food: foodData,
  consent: consentData,
  strength: strengthData,
  transfer: transferData,
  coaching: coachingData,
  questionnaire: coachingQuestionnaire,
  strengthTrainer: strengthTrainerReads,
  foodTrainer: foodTrainerReads,
  checkClientVersion: () => checkClientVersion(),
  resendPending: (accountId) => resendAndKeep(accountId),
};

export const defaultServices: AppServices = {
  now: () => new Date().toISOString() as Instant,
  data: defaultData,
};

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
  now: defaultServices.now,
  data: defaultData,
  signedIn: () => undefined,
  signOut: async () => undefined,
  sessionEnded: () => undefined,
});

const toAccount = (session: Session): Account => ({ id: session.accountId, email: session.email });

export function ServicesProvider({ value, children }: { value: AppServices; children: ReactNode }): ReactElement {
  const restore = value.account === undefined;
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
    if (__FEATURE_F_020__ && account === null && wasSignedIn.current) clearHeldInvitation();
    wasSignedIn.current = account !== null;
    // G-028: the last-loaded copies end with the session (sign-out, or a session that ended elsewhere).
    if (account === null) {
      readCache.clear();
      clearImportSession();
      forgetSearches();
    }
  }, [account]);
  useEffect(() => () => readCache.clear(), []); // the copies never outlive the app that loaded them
  const { identity, resendPending, checkClientVersion: checkVersion, transfer } = value.data;

  useEffect(() => {
    if (!restore) return;
    let live = true;
    void identity.restoreSession().then((restored) => {
      if (!live) return;
      const session = restored.ok ? restored.value : null;
      setAccount(session ? toAccount(session) : null);
      setRestoring(false);
      // G-133 (D-472): import records of an account that is no longer signed in go; the signed-in account's kept result
      // of a resent import is shown again until it has been seen.
      void transfer.purgeImportRecordsExcept(session ? session.accountId : null);
      if (!session) {
        // Ended while the page was closed: the tab's connected note names the trainer (P2-03).
        if (__FEATURE_F_020__ && restored.ok) dismissAccepted();
        return;
      }
      void transfer.readSentImport(session.accountId).then((kept) => {
        if (live && kept.ok && kept.value) restoreSentImport(kept.value);
      });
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
  }, [restore, identity, resendPending, checkVersion, transfer]);

  const signedIn = useCallback(
    (session: Session) => {
      setExpired(false);
      accountRef.current = toAccount(session);
      setAccount(accountRef.current);
      // G-133 (D-472): an account that expired earlier in this tab leaves no import records to the next one.
      void transfer.purgeImportRecordsExcept(session.accountId);
      // D-427, C-PL-05: the version check first; then what this account left pending goes out.
      void (checkVersion ? checkVersion() : Promise.resolve(null)).then((checked) => {
        if (checked?.ok && !checked.value.supported) setUpdateRequired(true);
        // Not for an account that left while the version check ran.
        else if (accountRef.current?.id === session.accountId) void resendPending(session.accountId);
      });
    },
    [checkVersion, resendPending, transfer],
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
      // Bump the import-session generation first: a resend still in flight must not keep its result after the discards.
      clearImportSession();
      // G-075: the import draft holds journal data and is removed at sign-out (unlike the workout draft, D-453).
      const leaver = accountRef.current;
      if (leaver) {
        await value.data.transfer.discardImportDraft(leaver.id);
        await value.data.transfer.discardSentImport(leaver.id);
        await foodReferenceReads.forgetProfile(leaver.id); // age and sex leave the device (Task 933)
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
      after?.();
    },
    [identity, value.data.transfer],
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
