// The composition root: services, router, shell and the mounted routes (ADR-015). An unmatched path renders SCR-003.
// Screens are composed here from each domain's public index (EN-3); links between domains are built from the route
// constants (UI-D02). Each domain's screens load on demand in their own route chunk (G-092); the start chunk holds the
// shell, sign-in, the account screen and the journal.
import { Fragment, Suspense, useEffect, useState, type ReactElement } from 'react';
import { clearHeldInvitation, ConnectionBanner } from '../domains/consent/index.ts';
import {
  AccentSection,
  AccountScreen,
  ConsentScreen,
  SignInScreen,
  type AccountLink,
  type Session,
} from '../domains/identity/index.ts';
import { applyAppearance, restoreAccent, saveDefaults, watchEnvironment } from '../platform/appearance/index.ts';
import { config } from '../platform/config.ts';
import { lazySection, LoadingState } from '../ui-kit/index.ts';
import { AppShell } from './AppShell.tsx';
import { WithBack } from './BackButton.tsx';
import { ConsentRedirect, HealthConsentProvider, isJournalPath, useHealthConsent } from './HealthConsent.tsx';
import { About } from './legal/About.tsx';
import { PrivacyNotice } from './legal/PrivacyNotice.tsx';
import { NotFound } from './NotFound.tsx';
import { OnboardingGate, OnboardingSheet } from './OnboardingGate.tsx';
import { RecallGate } from './RecallGate.tsx';
import { RouteErrorBoundary } from './RouteErrorBoundary.tsx';
import { lazyRoute } from './lazy-route.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { JournalToday } from './routes/JournalToday.tsx';
import { LinkAccountGate } from './LinkAccountGate.tsx';
import { matchRoute, PATHS, safeNext, screenKey } from './routes.ts';
import { COACHING_ROUTES } from './routes-coaching.ts';
import { COMMUNITY_PATHS, COMMUNITY_ROUTES } from './routes-community.ts';
import { DISCOVERY_PATHS, DISCOVERY_ROUTES } from './routes-discovery.ts';
import { FOOD_ROUTES } from './routes-food.ts';
import { STRENGTH_ROUTES } from './routes-strength.ts';
import { TRANSFER_ROUTES } from './routes-transfer.ts';
import { SETTINGS_PATHS, SETTINGS_ROUTES } from './routes-settings.ts';
import { HEALTH_PATHS, HEALTH_ROUTES } from './routes-health.ts';
import { SOCIAL_PATHS, SOCIAL_ROUTES } from './routes-social.ts';
import { BODY_PATHS, BODY_ROUTES } from './routes-body.ts';
import type { RouteDef } from './route-def.ts';
import { href, RouterProvider, useRouter } from './router.tsx';
import { defaultServices, ServicesProvider, useServices, type AppServices } from './services.tsx';

/** How long a session restore or a route chunk may take before the loading state shows. */
const LOADING_DELAY_MS = 400;

/**
 * SCR-010's banner slot (RV4-018): consent's CMP-169 after an acceptance in this tab (WP-058, UIAC-SCR010-03). Its link
 * opens SCR-033 for that trainer, or SCR-030 when F-021 is off and SCR-033 is not mounted (UI-D02).
 */
function JournalBanner(): ReactElement {
  return (
    <ConnectionBanner
      sharingHref={(id) =>
        __FEATURE_F_021__ ? href(`/conexiuni/antrenor/${encodeURIComponent(id)}`) : href('/conexiuni')
      }
    />
  );
}

// The route chunks (G-092). A chunk that fails to load throws to RouteErrorBoundary, which offers a retry. An optional
// part of a screen (`lazySection`) catches its own and leaves the screen in place.
/** SCR-002 after a withdrawal (ADR-049), loaded on demand so the start chunk carries no food commands. */
const DeleteFoodData = lazySection(() => import('./DeleteFoodData.tsx').then((m) => m.DeleteFoodData));
/** The client's due questionnaire on SCR-010 (F-073, Task 461), loaded on demand. */
const QuestionnairePrompt =
  __FEATURE_F_073__ && __FEATURE_F_020__
    ? lazySection(() => import('./QuestionnairePrompt.tsx').then((m) => m.QuestionnairePrompt))
    : null;
const FoodRoute = lazyRoute(() => import('./screens-food.tsx').then((m) => m.FoodRoute));
const StrengthRoute = lazyRoute(() => import('./screens-strength.tsx').then((m) => m.StrengthRoute));
const CoachingRoute = lazyRoute(() => import('./screens-coaching.tsx').then((m) => m.CoachingRoute));
const TransferRoute = lazyRoute(() => import('./screens-transfer.tsx').then((m) => m.TransferRoute));
const WeeklyRoute = lazyRoute(() => import('./routes/WeeklySummary.tsx').then((m) => m.WeeklySummary));
const HistoryRoute = lazyRoute(() => import('./routes/History.tsx').then((m) => m.History));
const TodayRoute = __FEATURE_F_109__
  ? lazyRoute(() => import('./routes/TodayChecklist.tsx').then((m) => m.TodayChecklist))
  : null;
const ProgressRoute = __FEATURE_F_018__
  ? lazyRoute(() => import('./routes/ProgressHub.tsx').then((m) => m.ProgressHub))
  : null;
const SettingsRoute = lazyRoute(() => import('./screens-settings.tsx').then((m) => m.SettingsRoute));
const SocialRoute = __FEATURE_F_139__
  ? lazyRoute(() => import('./screens-social.tsx').then((m) => m.SocialRoute))
  : null;
const HealthRoute = __FEATURE_F_140__
  ? lazyRoute(() => import('./screens-health.tsx').then((m) => m.HealthRoute))
  : null;
const DiscoveryRoute =
  __FEATURE_F_076__ || __FEATURE_F_026__
    ? lazyRoute(() => import('./screens-discovery.tsx').then((m) => m.DiscoveryRoute))
    : null;
const CommunityRoute = __COMMUNITY__
  ? lazyRoute(() => import('./screens-community.tsx').then((m) => m.CommunityRoute))
  : null;
const BodyRoute = __FEATURE_F_141__ ? lazyRoute(() => import('./screens-body.tsx').then((m) => m.BodyRoute)) : null;
const AdminRoute = lazyRoute(() => import('./screens-admin.tsx').then((m) => m.AdminRoute));

/** Loads every route chunk now (tests render routes synchronously after it). */
export function preloadRouteChunks(): Promise<unknown> {
  return Promise.all(
    [FoodRoute, StrengthRoute, CoachingRoute, TransferRoute, SettingsRoute, AdminRoute, WeeklyRoute, HistoryRoute]
      .concat(ProgressRoute ? [ProgressRoute] : [])
      .concat(SocialRoute ? [SocialRoute] : [])
      .concat(DiscoveryRoute ? [DiscoveryRoute] : [])
      .concat(HealthRoute ? [HealthRoute] : [])
      .concat(BodyRoute ? [BodyRoute] : [])
      .concat(TodayRoute ? [TodayRoute] : [])
      .concat(CommunityRoute ? [CommunityRoute] : [])
      .map((route) => route.preload()),
  );
}

const owns = (routes: ReadonlyArray<RouteDef>, id: string) => routes.some((r) => r.id === id);

/** The screen of a route a domain owns, from its route chunk; SCR-003 for an id no domain owns. */
function domainScreen(id: string, params: Record<string, string>): ReactElement {
  if (owns(FOOD_ROUTES, id)) return <FoodRoute routeId={id} params={params} />;
  if (owns(STRENGTH_ROUTES, id)) return <StrengthRoute routeId={id} params={params} />;
  if (owns(COACHING_ROUTES, id)) return <CoachingRoute routeId={id} params={params} />;
  if (owns(TRANSFER_ROUTES, id)) return <TransferRoute routeId={id} />;
  if (owns(SETTINGS_ROUTES, id)) return <SettingsRoute routeId={id} />;
  if (SocialRoute && owns(SOCIAL_ROUTES, id)) return <SocialRoute routeId={id} params={params} />;
  if (DiscoveryRoute && owns(DISCOVERY_ROUTES, id)) return <DiscoveryRoute routeId={id} params={params} />;
  if (CommunityRoute && owns(COMMUNITY_ROUTES, id)) return <CommunityRoute routeId={id} params={params} />;
  if (HealthRoute && owns(HEALTH_ROUTES, id)) return <HealthRoute />;
  if (BodyRoute && owns(BODY_ROUTES, id)) return <BodyRoute routeId={id} params={params} />;
  return <NotFound />;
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

/** RT-02 SCR-001: after sign-in, open `next` when it is a same-origin path (navigation.md §8), else the journal. */
function SignInRoute(): ReactElement {
  const { data, signedIn } = useServices();
  const { search, navigate } = useRouter();
  const next = safeNext(new URLSearchParams(search).get('next'));
  const haveCodeHref = __FEATURE_F_020__ ? href(`${PATHS.signIn}?next=${encodeURIComponent(PATHS.invitation)}`) : null;
  const onSignedIn = (session: Session) => {
    // One update: the route changes and the account is set together, so no guard sees one without the other.
    navigate(next ?? PATHS.journal, { replace: true });
    signedIn(session);
  };
  return (
    <SignInScreen
      identity={data.identity}
      invitationContext={next === PATHS.invitation}
      haveCodeHref={haveCodeHref}
      privacyHref={href(PATHS.privacy)}
      onSignedIn={onSignedIn}
    />
  );
}

/**
 * SCR-002 rows: the import (F-023) and export (F-060) entries of the enabled features (ADR-015), then the privacy
 * notice (SCR-058, LEG-04) and About (SCR-059, ADR-027).
 */
const ACCOUNT_LINKS: ReadonlyArray<AccountLink> = [
  ...(__FEATURE_F_020__ ? [{ to: href('/conexiuni'), labelKey: 'nav.connections', group: 'social' } as const] : []),
  ...(__FEATURE_F_023__ ? [{ to: href('/cont/import'), labelKey: 'account.import', group: 'data' } as const] : []),
  ...(__FEATURE_F_060__ ? [{ to: href('/cont/export'), labelKey: 'account.export', group: 'data' } as const] : []),
  ...(__FEATURE_F_126__
    ? [{ to: href('/cont/activitati'), labelKey: 'activitySource.accountLink', group: 'data' } as const]
    : []),
  ...(__FEATURE_F_139__
    ? [{ to: href(SOCIAL_PATHS.friends), labelKey: 'account.social', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__
    ? [{ to: href(DISCOVERY_PATHS.editor), labelKey: 'account.trainerProfile', group: 'social' } as const]
    : []),
  ...(__COMMUNITY__
    ? [{ to: href(COMMUNITY_PATHS.feed), labelKey: 'account.community', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__ && __FEATURE_F_077__
    ? [{ to: href(DISCOVERY_PATHS.search), labelKey: 'account.trainerSearch', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_076__ && __FEATURE_F_078__
    ? [{ to: href(DISCOVERY_PATHS.inquiries), labelKey: 'account.inquiries', group: 'social' } as const]
    : []),
  ...(__FEATURE_F_141__
    ? [{ to: href(BODY_PATHS.measurements), labelKey: 'account.body', group: 'health' } as const]
    : []),
  ...(__FEATURE_F_140__ ? [{ to: href(HEALTH_PATHS.cycle), labelKey: 'account.cycle', group: 'health' } as const] : []),
  ...(__FEATURE_F_009__
    ? [{ to: href(SETTINGS_PATHS.notifications), labelKey: 'account.notifications', group: 'settings' } as const]
    : []),
  ...(__FEATURE_F_009__ && __FEATURE_F_040__
    ? [{ to: href(SETTINGS_PATHS.reminders), labelKey: 'account.reminders', group: 'settings' } as const]
    : []),
  { to: href(PATHS.privacy), labelKey: 'legal.privacyLink', group: 'about' },
  { to: href(PATHS.about), labelKey: 'legal.aboutLink', group: 'about' },
];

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
 * RT-03 SCR-002. Sign-out drops the held invitation secret (UI-D25); with a workout draft on the device it first warns
 * that the draft stays here (UIAC-SCR002-02); the draft is never removed (F-001 E2).
 */
function AccountRoute(): ReactElement {
  const { account, data, signOut } = useServices();
  const { navigate } = useRouter();
  const { view, set, refresh } = useHealthConsent();
  const [wizard, setWizard] = useState(false);
  const draftOnDevice = async () => {
    if (!__FEATURE_F_018__ || !account) return false;
    const draft = await data.strength.loadDraft(account.id);
    return draft.ok && draft.value !== null;
  };
  const screen = (
    <AccountScreen
      onSetup={view.status === 'given' ? () => setWizard(true) : undefined}
      identity={data.identity}
      sessionEmail={account?.email ?? ''}
      links={ACCOUNT_LINKS}
      adminHref={href(PATHS.admin)}
      designHref={href('/design/')}
      draftOnDevice={draftOnDevice}
      {...(__FEATURE_F_124__
        ? { accentSection: <AccentSection {...(account ? { accountId: account.id } : {})} /> }
        : {})}
      {...(__FEATURE_F_048__ ? { restAlert: true } : {})}
      {...(account
        ? {
            consent: {
              accountId: account.id,
              latest: 'latest' in view ? view.latest : undefined,
              onRetry: view.status === 'unknown' ? refresh : undefined,
              giveAgainHref: href(PATHS.consent),
              onChanged: set,
              ...(__FEATURE_F_109__ || __FEATURE_F_118__ || __FEATURE_F_141__
                ? {
                    withdrawnActions: <DeleteFoodData accountId={account.id} />,
                  }
                : {}),
            },
          }
        : {})}
      onSignOut={() =>
        signOut(() => {
          if (__FEATURE_F_020__) clearHeldInvitation();
          navigate(PATHS.signIn, { replace: true });
        })
      }
    />
  );
  return (
    <>
      {screen}
      {wizard ? (
        <Suspense fallback={null}>
          <OnboardingSheet onDone={() => setWizard(false)} />
        </Suspense>
      ) : null}
    </>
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

/**
 * RT-33 SCR-057 (WP-065, AC-F001-05): the consent step. A confirmed consent opens `next` (the journal route that led
 * here) or the journal; "Nu acum" opens the account.
 */
function ConsentRoute(): ReactElement | null {
  const { account, data } = useServices();
  const { search, navigate } = useRouter();
  const { set } = useHealthConsent();
  const raw = safeNext(new URLSearchParams(search).get('next'));
  // `next` never points back at the consent step itself.
  const next = raw?.split('?')[0] === PATHS.consent ? null : raw;
  if (!account) return null;
  return (
    <WithBack parent={PATHS.account}>
      <ConsentScreen
        identity={data.identity}
        accountId={account.id}
        onGiven={(consent) => {
          set(consent);
          navigate(next ?? PATHS.journal, { replace: true });
        }}
        onNotNow={() => navigate(PATHS.account)}
        controller={config.controller}
      />
    </WithBack>
  );
}

function Outlet(): ReactElement | null {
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
          <SignInRoute />
        </RouteGuard>
      );
      break;
    case 'RT-03':
      screen = (
        <RouteGuard auth="signedIn" features={['F-001']}>
          <AccountRoute />
        </RouteGuard>
      );
      break;
    case 'RT-33':
      screen = (
        <RouteGuard auth="signedIn" features={['F-001']}>
          <ConsentRoute />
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
          <AdminRoute />
        </RouteGuard>
      );
      break;
    case 'RT-39':
      screen = (
        <RouteGuard auth="signedIn" features={['F-017', 'F-018']}>
          <WeeklyRoute />
        </RouteGuard>
      );
      break;
    case 'RT-41':
      screen = (
        <RouteGuard auth="signedIn" features={['F-017', 'F-018']}>
          <HistoryRoute />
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
          <JournalToday
            banner={
              __FEATURE_F_020__ ? (
                <>
                  <JournalBanner />
                  {QuestionnairePrompt ? <QuestionnairePrompt /> : null}
                </>
              ) : null
            }
          />
        </RouteGuard>
      );
      break;
    default:
      screen = match ? domainScreen(match.route.id, match.params) : <NotFound />;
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

export function App({ services = defaultServices }: { services?: AppServices }): ReactElement {
  return (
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
  );
}
