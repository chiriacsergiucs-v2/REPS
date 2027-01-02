// The health consent state of the signed-in account and the consent gate in front of the journal routes (WP-065;
// F-001 Accounts and sign-in; ADR-028, ADR-044, D-494). The server is the authority: without a current consent it
// refuses every journal write and gives the account none of its own journal data (F-003). The shell reads the latest
// record at sign-in and again on each move to a journal route, and opens the consent step instead of the journal when
// consent was never given or was withdrawn (AC-F001-05, AC-F001-07), so a refused read never shows as an empty journal.
// A read that fails (offline, unconfirmed) does not gate: the server still decides each read and write.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { consentStatus, latestConsent, type HealthConsent } from '@reps/domain-identity';
import { readCache } from '../platform/read-cache/index.ts';
import { useRouter } from './router.tsx';
import { PATHS } from './routes.ts';
import { useServices } from './services.tsx';

/** `loading` until the first answer; `unknown` when the read failed (no gate). */
export type ConsentView =
  | { status: 'loading' }
  | { status: 'unknown' }
  | { status: 'none' | 'given' | 'withdrawn'; latest: HealthConsent | null };

/** `refresh` reads the record again, so a withdrawal made elsewhere is seen; it does nothing before the first answer. */
type ConsentApi = { view: ConsentView; set(consent: HealthConsent): void; refresh(): void };

const ConsentContext = createContext<ConsentApi>({
  view: { status: 'unknown' },
  set: () => undefined,
  refresh: () => undefined,
});

export const CONSENT_PATH = PATHS.consent;

/**
 * The journal routes (D-494): the journal, food, workouts, the import, which writes workouts, and the activity import and list (F-126). Each path is written
 * inside its feature constant's branch, so a build that disables the feature does not carry it (T-201).
 */
const JOURNAL_ROOTS: ReadonlyArray<string> = [
  ...(__FEATURE_F_017__ || __FEATURE_F_018__ ? [PATHS.journal] : []),
  ...(__FEATURE_F_017__ ? ['/mancare'] : []),
  // SCR-114 draws food journal data into a picture (Task 473).
  ...(__FEATURE_F_137__ && __FEATURE_F_017__ ? ['/partajare'] : []),
  ...(__FEATURE_F_018__ ? ['/antrenamente', PATHS.progress] : []),
  // RT-134 saves a routine; a new account from a link gives the consent first and comes back.
  ...(__FEATURE_F_066__ && __FEATURE_F_018__ ? ['/rutina'] : []),
  ...(__FEATURE_F_017__ && __FEATURE_F_018__ ? [PATHS.weekly, PATHS.history] : []),
  ...(__FEATURE_F_023__ ? ['/cont/import'] : []),
  ...(__FEATURE_F_126__ ? ['/cont/activitati'] : []),
  ...(__FEATURE_F_141__ ? ['/cont/masuratori'] : []),
];

export function isJournalPath(path: string): boolean {
  return JOURNAL_ROOTS.some((root) => path === root || path.startsWith(`${root}/`));
}

export function HealthConsentProvider({ children }: { children: ReactNode }): ReactElement {
  const { account, data } = useServices();
  const accountId = account?.id ?? null;
  // Keyed by account: another account (or none) reads as `loading` until its own answer arrives.
  const [held, setHeld] = useState<{ accountId: string | null; view: ConsentView }>({
    accountId: null,
    view: { status: 'loading' },
  });
  const view = useMemo<ConsentView>(
    () => (held.accountId === accountId ? held.view : { status: 'loading' }),
    [held, accountId],
  );

  // Only the newest answer counts: a slow read never overwrites a later read or a confirmed answer.
  const newest = useRef(0);
  const answered = useRef<string | null>(null);
  const read = useCallback(() => {
    if (!accountId) return;
    const request = ++newest.current;
    void data.identity.getHealthConsents().then((found) => {
      if (request !== newest.current) return;
      const first = answered.current !== accountId;
      answered.current = accountId;
      if (!found.ok) {
        // A failed re-read keeps what is known.
        if (first) setHeld({ accountId, view: { status: 'unknown' } });
        return;
      }
      const latest = latestConsent(found.value);
      // Without consent nothing loaded before may show again (ADR-044).
      if (consentStatus(latest) !== 'given') readCache.clear();
      setHeld({ accountId, view: { status: consentStatus(latest), latest } });
    });
  }, [accountId, data]);

  useEffect(() => {
    read();
    return () => {
      newest.current += 1;
    };
  }, [read]);

  const refresh = useCallback(() => {
    if (answered.current === accountId) read();
  }, [accountId, read]);

  const set = useCallback(
    (consent: HealthConsent) => {
      newest.current += 1;
      answered.current = accountId;
      if (consentStatus(consent) !== 'given') readCache.clear();
      setHeld({ accountId, view: { status: consentStatus(consent), latest: consent } });
    },
    [accountId],
  );
  const api = useMemo(() => ({ view, set, refresh }), [view, set, refresh]);
  return <ConsentContext.Provider value={api}>{children}</ConsentContext.Provider>;
}

export function useHealthConsent(): ConsentApi {
  return useContext(ConsentContext);
}

/** Before the first journal use: opens SCR-057 with the journal path as `next`. */
export function ConsentRedirect(): null {
  const { path, search, navigate } = useRouter();
  useEffect(() => {
    navigate(`${CONSENT_PATH}?next=${encodeURIComponent(`${path}${search}`)}`, { replace: true });
  }, [path, search, navigate]);
  return null;
}
