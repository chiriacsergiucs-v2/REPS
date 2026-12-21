// The health consent state of the signed-in account and the consent gate in front of the journal routes (WP-065;
// F-001 Accounts and sign-in; ADR-028, D-494). The server is the authority: it refuses every journal write without a
// current consent (F-003). The shell reads the latest record once per sign-in to show the consent step before the
// first journal use (AC-F001-05) and the withdrawn banner after a withdrawal (AC-F001-07). A read that fails (offline,
// unconfirmed) does not gate: the journal opens and the server still decides each write.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { consentStatus, latestConsent, type HealthConsent } from '../domains/identity/index.ts';
import { t } from '@reps/i18n';
import { href, useRouter } from './router.tsx';
import { PATHS } from './routes.ts';
import { useServices } from './services.tsx';

/** `loading` until the first answer; `unknown` when the read failed (no gate). */
export type ConsentView =
  | { status: 'loading' }
  | { status: 'unknown' }
  | { status: 'none' | 'given' | 'withdrawn'; latest: HealthConsent | null };

type ConsentApi = { view: ConsentView; set(consent: HealthConsent): void };

const ConsentContext = createContext<ConsentApi>({ view: { status: 'unknown' }, set: () => undefined });

export const CONSENT_PATH = PATHS.consent;

/**
 * The journal routes (D-494): the journal, food, workouts, the import, which writes workouts, and the activity import and list (F-126). Each path is written
 * inside its feature constant's branch, so a build that disables the feature does not carry it (T-201).
 */
const JOURNAL_ROOTS: ReadonlyArray<string> = [
  ...(__FEATURE_F_017__ || __FEATURE_F_018__ ? [PATHS.journal] : []),
  ...(__FEATURE_F_017__ ? ['/mancare'] : []),
  ...(__FEATURE_F_018__ ? ['/antrenamente'] : []),
  ...(__FEATURE_F_017__ && __FEATURE_F_018__ ? [PATHS.weekly, PATHS.history] : []),
  ...(__FEATURE_F_023__ ? ['/cont/import'] : []),
  ...(__FEATURE_F_126__ ? ['/cont/activitati'] : []),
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

  useEffect(() => {
    if (!accountId) return;
    let live = true;
    void data.identity.getHealthConsents().then((read) => {
      if (!live) return;
      if (!read.ok) {
        setHeld({ accountId, view: { status: 'unknown' } });
        return;
      }
      const latest = latestConsent(read.value);
      setHeld({ accountId, view: { status: consentStatus(latest), latest } });
    });
    return () => {
      live = false;
    };
  }, [accountId, data]);

  const set = useCallback(
    (consent: HealthConsent) => {
      setHeld({ accountId, view: { status: consentStatus(consent), latest: consent } });
    },
    [accountId],
  );
  const api = useMemo(() => ({ view, set }), [view, set]);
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

/** After a withdrawal: the journal stays readable and deletable; new entries are refused by the server (D-494). */
export function ConsentWithdrawnBanner(): ReactElement {
  return (
    <div className="consent-banner" role="status">
      <p>{t('consent.withdrawnBanner')}</p>
      <a className="link" href={href(CONSENT_PATH)}>
        {t('consent.giveAgain')}
      </a>
    </div>
  );
}
