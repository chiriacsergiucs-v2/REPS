// The health consent state of the signed-in account (WP-065; F-001; ADR-028, ADR-044, D-494; the native counterpart of
// apps/web/src/app/HealthConsent.tsx). The server is the authority: without a current consent it refuses every journal
// write and gives the account none of its own journal data (F-003). The app reads the latest record at sign-in and again
// on each move to a journal route; a read that fails (offline, unconfirmed) does not gate. The journal routes are gated
// by features/identity/ConsentGate.tsx; the account section and the consent step read and change the state.
import { consentStatus, latestConsent, type ConsentStatus, type HealthConsent } from '@reps/domain-identity';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { loadedDays } from '../features/food/loaded-days.ts';
import { useSession } from './session.tsx';

/** `loading` until the first answer; `unknown` when the read failed. */
export type ConsentView =
  { status: 'loading' } | { status: 'unknown' } | { status: ConsentStatus; latest: HealthConsent | null };

/** `refresh` reads the record again, so a withdrawal made elsewhere is seen; it does nothing before the first answer. */
type ConsentApi = { view: ConsentView; set(consent: HealthConsent): void; refresh(): void };

const ConsentContext = createContext<ConsentApi>({
  view: { status: 'unknown' },
  set: () => undefined,
  refresh: () => undefined,
});

export function HealthConsentProvider({ children }: { children: ReactNode }) {
  const { account, identity } = useSession();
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
    void identity.getHealthConsents().then((found) => {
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
      if (consentStatus(latest) !== 'given') loadedDays.clear();
      setHeld({ accountId, view: { status: consentStatus(latest), latest } });
    });
  }, [accountId, identity]);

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
      if (consentStatus(consent) !== 'given') loadedDays.clear();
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
