// The composition root: services, router, shell and the mounted routes (ADR-015). An unmatched path renders SCR-003.
// The shell imports no domain screen: it takes them as parts (parts.tsx), which production.tsx supplies from each
// domain's public index (EN-3); links between domains are built from the route constants (UI-D02).
import { Fragment, Suspense, useEffect, type ReactElement } from 'react';
import { applyAppearance, restoreAccent, saveDefaults, watchEnvironment } from '../platform/appearance/index.ts';
import { config } from '../platform/config.ts';
import { LoadingState } from '../ui-kit/index.ts';
import { AppShell } from './AppShell.tsx';
import { ConsentRedirect, HealthConsentProvider, isJournalPath, useHealthConsent } from './HealthConsent.tsx';
import { About } from './legal/About.tsx';
import { PrivacyNotice } from './legal/PrivacyNotice.tsx';
import { LinkAccountGate } from './LinkAccountGate.tsx';
import { NotFound } from './NotFound.tsx';
import { OnboardingGate } from './OnboardingGate.tsx';
import { PartsProvider, useParts, type AppParts } from './parts.tsx';
import { RecallGate } from './RecallGate.tsx';
import { RouteErrorBoundary } from './RouteErrorBoundary.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { matchRoute, PATHS, screenKey } from './routes.ts';
import { BODY_ROUTES } from './routes-body.ts';
import { COACHING_ROUTES } from './routes-coaching.ts';
import { COMMUNITY_ROUTES } from './routes-community.ts';
import { DISCOVERY_ROUTES } from './routes-discovery.ts';
import { FOOD_ROUTES } from './routes-food.ts';
import { HEALTH_ROUTES } from './routes-health.ts';
import { SETTINGS_ROUTES } from './routes-settings.ts';
import { SOCIAL_ROUTES } from './routes-social.ts';
import { STRENGTH_ROUTES } from './routes-strength.ts';
import { TRANSFER_ROUTES } from './routes-transfer.ts';
import type { RouteDef } from './route-def.ts';
import { RouterProvider, useRouter } from './router.tsx';
import { ServicesProvider, useServices, type AppServices } from './services.tsx';

/** How long a session restore or a route chunk may take before the loading state shows. */
const LOADING_DELAY_MS = 400;

const owns = (routes: ReadonlyArray<RouteDef>, id: string) => routes.some((r) => r.id === id);

/** The screen of a route a domain owns, from its part; SCR-003 for an id no domain owns. */
function domainScreen(parts: AppParts, id: string, params: Record<string, string>): ReactElement {
  const owned: ReadonlyArray<readonly [ReadonlyArray<RouteDef>, AppParts['FoodRoute']]> = [
    [FOOD_ROUTES, parts.FoodRoute],
    [STRENGTH_ROUTES, parts.StrengthRoute],
    [COACHING_ROUTES, parts.CoachingRoute],
    [TRANSFER_ROUTES, parts.TransferRoute],
    [SETTINGS_ROUTES, parts.SettingsRoute],
    [SOCIAL_ROUTES, parts.SocialRoute],
    [DISCOVERY_ROUTES, parts.DiscoveryRoute],
    [COMMUNITY_ROUTES, parts.CommunityRoute],
    [HEALTH_ROUTES, parts.HealthRoute],
    [BODY_ROUTES, parts.BodyRoute],
  ];
  const Screen = owned.find(([routes]) => owns(routes, id))?.[1];
  return Screen ? <Screen routeId={id} params={params} /> : <NotFound />;
}

/**
 * RT-01: `/` opens the journal when signed in, sign-in otherwise. With a workout draft of the account on the device it
 * opens SCR-021 instead, without a tap (UI-D23, RV3-008, UIAC-SCR021-04); an unreadable draft opens the journal, whose
 * workout card says so.
 */
function RootRedirect(): null {
  const { account, data } = useServices();
  const { navigate } = useRouter();
  useEffect(() => {
    if (!account) return navigate(PATHS.signIn, { replace: true });
    if (!__FEATURE_F_018__) return navigate(PATHS.journal, { replace: true });
    let live = true;
    void data.strength.loadDraft(account.id).then((draft) => {
      if (live) navigate(draft.ok && draft.value ? '/antrenamente/activ' : PATHS.journal, { replace: true });
    });
    return () => {
      live = false;
    };
  }, [account, data, navigate]);
  return null;
}

/** RT-34 SCR-058 and RT-35 SCR-059: open signed in and signed out; "Înapoi" leads to Cont or to sign-in. */
function LegalRoute({ screen }: { screen: 'privacy' | 'about' }): ReactElement {
  const { account } = useServices();
  const parent = account ? PATHS.account : PATHS.signIn;
  return screen === 'privacy' ? (
    <PrivacyNotice controller={config.controller} parent={parent} />
  ) : (
    <About
      controller={config.controller}
      clientBuild={config.clientBuild}
      buildSha={config.buildSha}
      parent={parent}
      privacyPath={PATHS.privacy}
    />
  );
}

/**
 * Keeps the appearance current (Task 694): applies it at start, when the system colour scheme or transparency setting
 * changes, after each sign-in reads the admin defaults into the device cache, and shows the account's stored accent
 * (Task 229).
 */
function AppearanceSync(): null {
  const { account, data } = useServices();
  useEffect(() => {
    applyAppearance();
    return watchEnvironment(() => {
      applyAppearance();
    });
  }, []);
  const accountId = account?.id ?? null;
  useEffect(() => {
    if (__FEATURE_F_124__) return restoreAccent(accountId);
    return undefined;
  }, [accountId]);
  useEffect(() => {
    if (!account) return;
    let live = true;
    void data.identity.getAppSettings().then((read) => {
      if (!live || !read.ok) return;
      saveDefaults(read.value.defaults);
      applyAppearance();
    });
    return () => {
      live = false;
    };
  }, [account, data]);
  return null;
}

function Outlet(): ReactElement | null {
  const parts = useParts();
  const { SignInRoute, AccountRoute, ConsentRoute, AdminRoute, WeeklyRoute, HistoryRoute } = parts;
  const { TodayRoute, ProgressRoute, JournalRoute, journalBanners = [] } = parts;
  const { path } = useRouter();
  const { restoring, account } = useServices();
  const consent = useHealthConsent();
  const journal = isJournalPath(path);
  const { refresh } = consent;
  useEffect(() => {
    if (journal) refresh();
  }, [path, journal, refresh]);
  const pending = <LoadingState rows={3} delayMs={LOADING_DELAY_MS} />;
  const match = matchRoute(path);
  // A public page does not wait for the session restore, so it needs no request to show (Task 426).
  if (restoring && match?.route.auth !== 'public') return pending;
  let screen: ReactElement;
  switch (match?.route.id) {
    case 'RT-01':
      screen = <RootRedirect />;
      break;
    case 'RT-02':
      screen = (
        <RouteGuard auth="signedOut" features={['F-001']}>
          {SignInRoute ? <SignInRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-03':
      screen = (
        <RouteGuard auth="signedIn" features={['F-001']}>
          {AccountRoute ? <AccountRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-33':
      screen = (
        <RouteGuard auth="signedIn" features={['F-001']}>
          {ConsentRoute ? <ConsentRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-34':
      screen = (
        <RouteGuard auth="any" features={['F-001']}>
          <LegalRoute screen="privacy" />
        </RouteGuard>
      );
      break;
    case 'RT-35':
      screen = (
        <RouteGuard auth="any" features={['F-001']}>
          <LegalRoute screen="about" />
        </RouteGuard>
      );
      break;
    case 'RT-37':
      screen = (
        <RouteGuard auth="signedIn" features={['F-001']}>
          {AdminRoute ? <AdminRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-39':
      screen = (
        <RouteGuard auth="signedIn" features={['F-017', 'F-018']}>
          {WeeklyRoute ? <WeeklyRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-41':
      screen = (
        <RouteGuard auth="signedIn" features={['F-017', 'F-018']}>
          {HistoryRoute ? <HistoryRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-110':
      screen = (
        <RouteGuard auth="signedIn" features={['F-109']}>
          {TodayRoute ? <TodayRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-84':
      screen = (
        <RouteGuard auth="signedIn" features={['F-018']}>
          {ProgressRoute ? <ProgressRoute /> : null}
        </RouteGuard>
      );
      break;
    case 'RT-05':
      screen = (
        <RouteGuard auth="signedIn" features={__FEATURE_F_017__ ? ['F-017'] : ['F-018']}>
          {JournalRoute ? (
            <JournalRoute
              banner={__FEATURE_F_020__ ? journalBanners.map((Banner, index) => <Banner key={index} />) : null}
            />
          ) : null}
        </RouteGuard>
      );
      break;
    default:
      screen = match ? domainScreen(parts, match.route.id, match.params) : <NotFound />;
  }
  // The consent gate (D-494, ADR-044): a journal route shows only with a current consent. While the record loads the
  // screen is not mounted, so it starts no read; without consent the consent step opens. When the record cannot be read
  // the screen shows: the server decides every read and write (F-003).
  if (account && match && journal) {
    if (consent.view.status === 'loading') screen = pending;
    else if (consent.view.status === 'none' || consent.view.status === 'withdrawn') screen = <ConsentRedirect />;
  }
  return (
    <RouteErrorBoundary resetKey={path}>
      {/* Keyed by screen (the path, except on a date route): each route's guard and local state start fresh, and a route
          whose chunk is loading never keeps the previous screen mounted and hidden. A loading state shows only when it
          takes long. */}
      <Suspense key={screenKey(path)} fallback={pending}>
        <Fragment key={screenKey(path)}>{screen}</Fragment>
      </Suspense>
    </RouteErrorBoundary>
  );
}

export function App({ parts, services }: { parts: AppParts; services: AppServices }): ReactElement {
  return (
    <PartsProvider value={parts}>
      <ServicesProvider value={services}>
        <HealthConsentProvider>
          <RouterProvider>
            <AppShell>
              <AppearanceSync />
              <Outlet />
              <LinkAccountGate />
              <OnboardingGate>
                {__FEATURE_F_121__ && __FEATURE_F_017__ && __FEATURE_F_018__ ? <RecallGate /> : null}
              </OnboardingGate>
            </AppShell>
          </RouterProvider>
        </HealthConsentProvider>
      </ServicesProvider>
    </PartsProvider>
  );
}
