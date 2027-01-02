// The root layout (ADR-032, Tasks 705 and 707): the platform is set up first (the packages get their native
// implementations, platform/setup.ts), the splash stays until that is done and the intro (Task 1072; not with Reduce Motion)
// has its first frame, then the theme (the device's appearance choice, Task 721), the session and the routes.
// Signed out: the welcome and sign-in routes; signed in: the app routes. While the device's session is restored a loading
// state shows; a build older than the server's minimum shows "Actualizare necesară" and nothing else (C-PL-05, D-450).
import { t } from '@reps/i18n';
import {
  AppText,
  Loading,
  Screen,
  statusBarStyle,
  useReduceMotion,
  useTheme,
  type BlurComponent,
} from '@reps/ui-native';
import { BlurView } from 'expo-blur';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { clearHeldInvitation } from '../src/features/consent/held.ts';
import { useInvitationLinks } from '../src/features/consent/use-invitation-links.ts';
import { Intro } from '../src/features/Intro.tsx';
import { IntroContext, type IntroState } from '../src/features/intro-state.ts';
import { AppearanceProvider, useAccountAccent, useAppDefaultsSync } from '../src/platform/appearance.tsx';
import { setupPlatform } from '../src/platform/setup.ts';
import { SessionProvider, useSession } from '../src/session/session.tsx';

export { ErrorBoundary } from '../src/features/ErrorBoundary.tsx';

void SplashScreen.preventAutoHideAsync();

/** The glass surfaces' blur (Task 713): expo-blur's view, handed to the kit, which imports no native module. */
const GlassBlur: BlurComponent = (props) => <BlurView {...props} />;

function Routes() {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { account, identity, restoring, updateRequired } = useSession();
  // The admin appearance defaults, read once after sign-in; offline or an error keeps the cached ones (Task 721).
  const readSettings = useCallback(() => identity.getAppSettings(), [identity]);
  useAppDefaultsSync(account !== null, readSettings);
  useAccountAccent(account?.id ?? null);

  // The invitation secret and the connected note live in memory only and end with the session.
  // An invitation link that arrived signed out stays held until sign-in, so only an end of a signed-in session clears it.
  const wasSignedIn = useRef(false);
  useEffect(() => {
    if (account === null && wasSignedIn.current) clearHeldInvitation();
    wasSignedIn.current = account !== null;
  }, [account]);
  useInvitationLinks(account !== null);

  const statusBar = <StatusBar style={statusBarStyle(theme)} />;
  if (restoring) {
    return (
      <>
        {statusBar}
        <Screen>
          <Loading label={t('state.loading')} />
        </Screen>
      </>
    );
  }
  if (updateRequired) {
    return (
      <>
        {statusBar}
        <Screen scroll>
          <AppText variant="title">{t('update.required.title')}</AppText>
          <AppText>{t('update.required.bodyApp')}</AppText>
        </Screen>
      </>
    );
  }
  return (
    <>
      {statusBar}
      <Stack
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? 'fade' : 'default',
          contentStyle: { backgroundColor: theme.colors.surface100 },
        }}
      >
        {/* "/" shows the welcome screen or the journal, so it is in neither group. */}
        <Stack.Screen name="index" />
        <Stack.Protected guard={account === null}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
        {/* The privacy notice and About are open signed in and signed out (LEG-04, RT-34 and RT-35). */}
        <Stack.Screen name="privacy" />
        <Stack.Screen name="about" />
        <Stack.Protected guard={account !== null}>
          <Stack.Screen name="(app)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [intro, setIntro] = useState<IntroState>('none');
  const endIntro = useCallback(() => setIntro('over'), []);

  useEffect(() => {
    const reduceMotionRead = AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
    void Promise.all([setupPlatform(), reduceMotionRead]).then(([, reduceMotion]) => {
      setIntro(reduceMotion ? 'none' : 'playing');
      setReady(true);
      if (reduceMotion) void SplashScreen.hideAsync();
    });
  }, []);

  if (!ready) return null;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppearanceProvider blur={GlassBlur}>
        <SessionProvider>
          <IntroContext value={intro}>
            <Routes />
          </IntroContext>
        </SessionProvider>
      </AppearanceProvider>
      {intro === 'playing' ? <Intro onDone={endIntro} /> : null}
    </GestureHandlerRootView>
  );
}
