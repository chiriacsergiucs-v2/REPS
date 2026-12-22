// The consent gate in front of the journal routes (D-494), with the rules of the web shell (apps/web/src/app/App.tsx):
// with no consent the consent step opens with the route as `next`; after a withdrawal the route stays under a banner;
// while the record loads the route's screen waits (the web shows it); when the read fails (offline) the route shows: the
// server refuses every journal write without consent (F-003).
import { t } from '@reps/i18n';
import { Button, Screen, StatusBanner, useTheme } from '@reps/ui-native';
import { router, useGlobalSearchParams, usePathname } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { isJournalPath } from './journal-paths.ts';
import { LoadingLine } from '../ui.tsx';

export function ConsentGate({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const { view } = useHealthConsent();
  const journal = isJournalPath(path);
  const blocked = journal && view.status === 'none';
  const withdrawn = journal && view.status === 'withdrawn';
  const query = Object.entries(params)
    .flatMap(([key, value]) => (typeof value === 'string' ? [`${key}=${encodeURIComponent(value)}`] : []))
    .join('&');
  const next = query ? `${path}?${query}` : path;

  useEffect(() => {
    if (blocked) router.replace({ pathname: '/consent', params: { next } });
  }, [blocked, next]);

  // One tree in every state, so the navigator is never remounted.
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface100 }}>
      {withdrawn ? (
        <View style={{ gap: theme.spacing.space2, paddingTop: insets.top, paddingHorizontal: theme.spacing.space4 }}>
          <StatusBanner message={t('consent.withdrawnBanner')} />
          <Button label={t('consent.giveAgain')} variant="secondary" onPress={() => router.push('/consent')} />
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={withdrawn ? { ...insets, top: 0 } : insets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

/**
 * A journal route's screen is not mounted, so starts no read, while the consent record loads or when there is none (the
 * redirect is ConsentGate's). A failed read (`unknown`) mounts it, as on the web.
 */
function GatedScreen({ name, children }: { name: string; children: ReactNode }) {
  const { view } = useHealthConsent();
  if (!isJournalPath(`/${name}`)) return children;
  if (view.status === 'loading') {
    return (
      <Screen>
        <LoadingLine />
      </Screen>
    );
  }
  return view.status === 'none' ? null : children;
}

/** The `screenLayout` of the signed-in stack and tabs: their route names are the paths under `(app)`. */
export function consentScreenLayout({ route, children }: { route: { name: string }; children: ReactNode }) {
  return <GatedScreen name={route.name}>{children}</GatedScreen>;
}
