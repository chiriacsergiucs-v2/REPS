// The health consent state of the signed-in account (WP-065; F-001; ADR-028, D-494; the native counterpart of
// apps/web/src/app/HealthConsent.tsx). The server is the authority: it refuses every journal write without a current
// consent (F-003). The app reads the latest record once per sign-in; a read that fails (offline, unconfirmed) does not
// gate. No journal screen exists in the mobile app yet (Task 708), so nothing is gated here; the account section and the
// consent step read and change the state.
import { consentStatus, latestConsent, type ConsentStatus, type HealthConsent } from '@ritm/domain-identity';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSession } from './session.tsx';

/** `loading` until the first answer; `unknown` when the read failed. */
export type ConsentView =
  { status: 'loading' } | { status: 'unknown' } | { status: ConsentStatus; latest: HealthConsent | null };

type ConsentApi = { view: ConsentView; set(consent: HealthConsent): void };

const ConsentContext = createContext<ConsentApi>({ view: { status: 'unknown' }, set: () => undefined });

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

  useEffect(() => {
    if (!accountId) return;
    let live = true;
    void identity.getHealthConsents().then((read) => {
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
  }, [accountId, identity]);

  const set = useCallback(
    (consent: HealthConsent) => setHeld({ accountId, view: { status: consentStatus(consent), latest: consent } }),
    [accountId],
  );
  const api = useMemo(() => ({ view, set }), [view, set]);
  return <ConsentContext.Provider value={api}>{children}</ConsentContext.Provider>;
}

export function useHealthConsent(): ConsentApi {
  return useContext(ConsentContext);
}
