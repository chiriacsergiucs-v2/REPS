// The consent gate in front of the journal routes (D-494, ADR-044), with the rules of the web shell
// (apps/web/src/app/App.tsx): with no consent, or after a withdrawal, the consent step opens with the route as `next`;
// while the record loads the route's screen waits; when the read fails (offline) the route shows: the server decides
// every journal read and write (F-003).
import { t } from '@reps/i18n';
import { Button, Screen } from '@reps/ui-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { useHealthConsent, type ConsentView } from '../../session/health-consent.tsx';
import { isJournalPath } from './journal-paths.ts';
import { LoadingLine } from '../ui.tsx';

/** The tab screens have the tab bar, not Back. */
const TABS = ['journal', 'food', 'strength', 'connections', 'account'];

const refused = (view: ConsentView) => view.status === 'none' || view.status === 'withdrawn';

export function ConsentGate({ children }: { children: ReactNode }) {
  const path = usePathname();
  const params = useGlobalSearchParams();
  const { view, refresh } = useHealthConsent();
  const journal = isJournalPath(path);
  const blocked = journal && refused(view);
  const query = Object.entries(params)
    .flatMap(([key, value]) => (typeof value === 'string' ? [`${key}=${encodeURIComponent(value)}`] : []))
    .join('&');
  const next = query ? `${path}?${query}` : path;

  useEffect(() => {
    if (journal) refresh();
  }, [path, journal, refresh]);

  useEffect(() => {
    if (blocked) router.replace({ pathname: '/consent', params: { next } });
  }, [blocked, next]);

  return children;
}

/**
 * A journal route's screen is not mounted, so starts no read, while the consent record loads or without consent (the
 * redirect is ConsentGate's). A failed read (`unknown`) mounts it, as on the web.
 */
function GatedScreen({ name, children }: { name: string; children: ReactNode }) {
  const { view } = useHealthConsent();
  if (!isJournalPath(`/${name}`)) return children;
  if (view.status === 'loading') {
    return (
      <Screen>
        {TABS.includes(name) ? null : (
          <Button variant="secondary" label={t('action.back')} onPress={() => router.back()} />
        )}
        <LoadingLine />
      </Screen>
    );
  }
  return refused(view) ? null : children;
}

/** The `screenLayout` of the signed-in stack and tabs: their route names are the paths under `(app)`. */
export function consentScreenLayout({ route, children }: { route: { name: string }; children: ReactNode }) {
  return <GatedScreen name={route.name}>{children}</GatedScreen>;
}
