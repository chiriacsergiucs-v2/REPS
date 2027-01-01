// The coaching screens mounted by route id (FLOW 12). Each case wraps its screen in a RouteGuard with its features; kept
// apart so domain work does not collide in App.tsx. Returns null for a route id this domain does not own.
// Consent screens (WP-050, WP-058, WP-051, WP-052) are composed here: the shell gives them the account, the consent
// `data/`, ready hrefs built from the route constants (UI-D02) and, for SCR-040, the display name through identity
// (consent imports no other domain, domains.md › V1 TypeScript edges).
import { useCallback, useEffect, useState, type ReactElement, type ReactNode } from 'react';
import {
  circleData,
  CircleScreen,
  FeedingEventScreen,
  ConnectionsScreen,
  InvitationEntry,
  InviteScreen,
  PendingInvitationsScreen,
  SharingOverviewScreen,
  sharingOverviewData,
  SharingScreen,
} from '../domains/consent/index.ts';
import {
  AssignedWorkoutsScreen,
  AssignPlanScreen,
  ClientsList,
  coachingPlans,
  coachingWeekTags,
  commentAudience,
  PlansScreen,
  SessionCoachingPanel,
} from '../domains/coaching/index.ts';
import type { Connection } from '../domains/consent/index.ts';
import { ClientFoodDayScreen, foodTrainerDayReviews, TrainerGoalForm } from '../domains/food/index.ts';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tCircle } from '@reps/i18n/circle';
import { tS4 } from '@reps/i18n/screens-s4';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { civilDateAt, parseCivilDate, type CivilDate, deviceZone, mondayOf } from '@reps/shared/time';
import { LoadingState, ReadError, readFailureText, useToast, type IconName } from '../ui-kit/index.ts';
import { BackButton, WithBack } from './BackButton.tsx';
import { ClientPage, ConnectionError, DeniedScreen, useTrainerConnection } from './ClientPage.tsx';
import { clientPath } from './routes-coaching.ts';
import { ClientSession } from './ClientSession.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { TrainerHome } from './dashboard/TrainerHome.tsx';
import { PATHS } from './routes.ts';
import { ASSIGNED_PATH, PLANS_PATH, SHARING_OVERVIEW_PATH, TRAINER_HOME_PATH } from './routes-coaching.ts';
import { TEMPLATES_PATH, TEMPLATES_SENT_PATH } from './routes-food.ts';
import { useClients } from './use-clients.ts';
import { href, useBack, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { clientLabel, coachingSwitches } from './trainer-shared.ts';

/** `<origin><base>` of this app, for the invitation link (D-410). */
const appRoot = (): string => `${window.location.origin}${href('/').replace(/\/$/, '')}`;

/** SCR-030 weekly tag panel (Task 342, PF-131); mounted only with F-090. */
function TaggedClients({
  clients,
  renderClient,
}: {
  clients: ReadonlyArray<Connection>;
  renderClient: (client: Connection) => ReactNode;
}): ReactElement | null {
  const { account, now } = useServices();
  if (!account) return null;
  return (
    <ClientsList
      clients={clients}
      renderClient={renderClient}
      tags={coachingWeekTags}
      accountId={account.id}
      thisWeek={mondayOf(civilDateAt(now(), deviceZone()))}
    />
  );
}

function ConnectionsRoute(): ReactElement {
  const { data } = useServices();
  const rowsOf = (links: ReadonlyArray<{ to: string; label: string; icon: IconName; tone?: 'fresh' | 'accent' }>) =>
    links.map((link) => ({ ...link, to: href(link.to) }));
  // Conexiuni is opened from the account screen, so that is where "Înapoi" goes without a history.
  return (
    <WithBack parent={PATHS.account}>
      <ConnectionsScreen
        data={data.consent}
        hrefs={{
          haveCode: href(PATHS.invitation),
          invite: href('/conexiuni/invita'),
          pending: href('/conexiuni/invitatii'),
          sharing: (id) => href(`/conexiuni/antrenor/${encodeURIComponent(id)}`),
          overview: __FEATURE_F_021__ && __FEATURE_F_064__ ? href(SHARING_OVERVIEW_PATH) : null,
          trainerHome: __FEATURE_F_098__ && __FEATURE_F_090__ ? href(TRAINER_HOME_PATH) : null, // SCR-069 (Task 761)
          client: __FEATURE_F_090__ ? (id) => href(clientPath(id)) : null, // SCR-042 (WP-059)
        }}
        {...(__FEATURE_F_090__ ? { ClientsSlot: TaggedClients } : {})}
        links={rowsOf([
          ...(__FEATURE_F_011__ ? [{ to: PLANS_PATH, label: tS4('plans.link'), icon: 'notebook' as const }] : []),
          ...(__FEATURE_F_011__
            ? [{ to: ASSIGNED_PATH, label: tS4('assigned.link'), icon: 'dumbbell' as const, tone: 'fresh' as const }]
            : []),
          ...(__FEATURE_F_044__ && __FEATURE_F_099__
            ? [
                {
                  to: TEMPLATES_SENT_PATH,
                  label: tS4('templates.link'),
                  icon: 'utensils' as const,
                  tone: 'accent' as const,
                },
                { to: TEMPLATES_PATH, label: tS4('received.link'), icon: 'bowl' as const, tone: 'fresh' as const },
              ]
            : []),
          ...(__CARE_CIRCLE__
            ? [{ to: '/conexiuni/cerc', label: tCircle('circle.title'), icon: 'people' as const }]
            : []),
        ])}
      />
    </WithBack>
  );
}

/** RT-126..RT-128 SCR-126 (Task 1021): the trainer's plans, one plan's assignment and the client's assigned workouts. */
function PlansRoute(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <PlansScreen
        data={coachingPlans}
        accountId={account.id}
        assignHref={(planId) => href(`${PLANS_PATH}/${planId}/atribuie`)}
      />
    </WithBack>
  );
}

function AssignPlanRoute({ planId }: { planId: Uuid }): ReactElement | null {
  const { account } = useServices();
  const [clients, reload] = useClients();
  if (!account) return null;
  return (
    <WithBack parent={PLANS_PATH}>
      {clients.status === 'loading' ? <LoadingState rows={3} /> : null}
      {clients.status === 'error' ? <ReadError text={readFailureText(clients.error)} onRetry={reload} /> : null}
      {clients.status === 'ready' ? (
        <AssignPlanScreen data={coachingPlans} accountId={account.id} planId={planId} clients={clients.value} />
      ) : null}
    </WithBack>
  );
}

function AssignedRoute(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <AssignedWorkoutsScreen
        data={coachingPlans}
        accountId={account.id}
        {...(__FEATURE_F_018__ ? { workoutsHref: href('/antrenamente') } : {})}
      />
    </WithBack>
  );
}

function planScreen(routeId: string, params: Record<string, string>): ReactElement {
  if (routeId === 'RT-127') {
    const plan = parseUuid(params.planId ?? '');
    if (!plan.ok) return <NotFound />;
    return (
      <RouteGuard auth="signedIn" features={['F-020', 'F-011']}>
        <AssignPlanRoute planId={plan.value} />
      </RouteGuard>
    );
  }
  return (
    <RouteGuard auth="signedIn" features={['F-020', 'F-011']}>
      {routeId === 'RT-126' ? <PlansRoute /> : <AssignedRoute />}
    </RouteGuard>
  );
}

function CircleRoute(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <CircleScreen
        data={circleData}
        accountId={account.id}
        circleHref={(id) => href(`/conexiuni/cerc/${encodeURIComponent(id)}`)}
      />
    </WithBack>
  );
}

function CircleEventsRoute({ circleId }: { circleId: string }): ReactElement | null {
  const { account, now } = useServices();
  const { navigate } = useRouter();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni/cerc">
      <FeedingEventScreen
        data={circleData}
        accountId={account.id}
        circleId={circleId}
        now={now}
        onLeft={() => navigate('/conexiuni/cerc', { replace: true })}
      />
    </WithBack>
  );
}

function InvitationRoute(): ReactElement | null {
  const { account, data } = useServices();
  const { navigate } = useRouter();
  const toast = useToast();
  const onSignInNeeded = useCallback(
    () => navigate(`${PATHS.signIn}?next=${encodeURIComponent(PATHS.invitation)}`, { replace: true }),
    [navigate],
  );
  const sharingHrefFor = useCallback(
    async (trainerEmail: string) => {
      const listed = await data.consent.listMyConnections();
      const found = listed.ok
        ? listed.value.find((c) => c.myPosition === 'client' && c.trainerEmail === trainerEmail)
        : undefined;
      return found ? href(`/conexiuni/antrenor/${encodeURIComponent(found.relationshipId)}`) : null;
    },
    [data.consent],
  );
  return (
    // Signed out, the screen is reached from a link and has no parent in the app.
    <div className="screen">
      {account ? <BackButton parent="/conexiuni" /> : null}
      <InvitationEntry
        data={data.consent}
        accountId={account?.id ?? null}
        onSignInNeeded={onSignInNeeded}
        onAccepted={() => navigate(PATHS.journal, { replace: true })}
        onDeclined={() => {
          // The toast belongs to SCR-010: it survives the one route change that follows (CMP-015, G-019).
          toast.show({ text: t('inv.declined'), tone: 'info' }, { afterNavigation: true });
          navigate(PATHS.journal, { replace: true });
        }}
        sharingHrefFor={sharingHrefFor}
        connectionsHref={href('/conexiuni')}
      />
    </div>
  );
}

function InviteRoute(): ReactElement | null {
  const { account, data } = useServices();
  const [savedName, setSavedName] = useState<string | null>(null);
  // A failed read keeps `savedName` unknown, so nothing is sent before it is known whether a name is needed.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.identity.getMyProfile().then((profile) => {
      if (!live) return;
      if (profile.ok) setSavedName(profile.value.displayName ?? '');
      setFailed(!profile.ok);
    });
    return () => {
      live = false;
    };
  }, [data.identity, attempt]);
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      {failed ? <ReadError text={t('error.generic')} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      <InviteScreen
        data={data.consent}
        accountId={account.id}
        savedName={savedName}
        saveName={async (displayName) => {
          const input = { displayName };
          const saved = await runWithPending(pendingKey(account.id, 'identity_update_name'), input, (operationId) =>
            data.identity.updateDisplayName(input, { operationId, accountId: account.id }),
          );
          if (saved.ok) setSavedName(displayName);
          return saved.ok;
        }}
        appRoot={appRoot()}
        invitationPath={PATHS.invitation}
      />
    </WithBack>
  );
}

function PendingRoute(): ReactElement | null {
  const { account, data } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <PendingInvitationsScreen
        data={data.consent}
        accountId={account.id}
        appRoot={appRoot()}
        invitationPath={PATHS.invitation}
        inviteHref={href('/conexiuni/invita')}
      />
    </WithBack>
  );
}

function SharingRoute({ relationshipId }: { relationshipId: string }): ReactElement | null {
  const { account, data } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/conexiuni">
      <SharingScreen data={data.consent} accountId={account.id} relationshipId={relationshipId} />
    </WithBack>
  );
}

/**
 * The coaching slot of SCR-022 (the client's own session; F-022, F-069, RV2-016): the trainers' notes and her comments,
 * with the comment audience from the server-confirmed connections (D-327). Null when neither feature is on.
 */
export function SessionCoachingSlot({ sessionId }: { sessionId: Uuid }): ReactElement | null {
  const { account, data } = useServices();
  const [read, setRead] = useState<Awaited<ReturnType<typeof data.consent.listMyConnections>> | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.consent.listMyConnections().then((found) => {
      if (live) setRead(found);
    });
    return () => {
      live = false;
    };
  }, [data.consent, attempt]);
  const switches = coachingSwitches();
  if (!account || read === null || !__FEATURE_F_020__) return null;
  const connections: Connection[] = read.ok ? read.value : [];
  return (
    <SessionCoachingPanel
      mode="client"
      data={data.coaching}
      accountId={account.id}
      sessionId={sessionId}
      features={{ notes: switches.notes, comments: switches.comments }}
      hasConnection={connections.some((c) => c.myPosition === 'client')}
      audience={read.ok ? commentAudience(connections) : null}
      audienceError={read.ok ? undefined : read.error}
      onRetryAudience={() => setAttempt((n) => n + 1)}
    />
  );
}

/** RT-23 SCR-045 (WP-036): the client's food day, read only, no totals (BR-025). */
function ClientFoodRoute({ relationshipId, date }: { relationshipId: Uuid; date: CivilDate }): ReactElement | null {
  const { now, data, account } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  const [conn, reload] = useTrainerConnection(relationshipId);
  const back = useBack(clientPath(relationshipId));
  if (conn.status === 'missing') return <DeniedScreen backTo={href('/conexiuni')} />;
  if (conn.status === 'error') return <ConnectionError error={conn.error} onRetry={reload} />;
  if (conn.status !== 'ready') return <LoadingState rows={3} />;
  const c = conn.value;
  return (
    <ClientFoodDayScreen
      onBack={back}
      data={data.foodTrainer}
      clientId={c.clientId}
      label={clientLabel(c)}
      date={date}
      today={civilDateAt(now(), deviceZone())}
      online={online}
      nutritionShared={c.grants.nutrition.state === 'shared'}
      backHref={href(clientPath(relationshipId))}
      onDate={(next) => navigate(`${clientPath(relationshipId)}/mancare/${next}`, { replace: true })}
      accountId={account?.id}
      GoalSlot={__FEATURE_F_093__ ? TrainerGoalForm : undefined}
      reviews={__FEATURE_F_039__ ? foodTrainerDayReviews : undefined}
    />
  );
}

/** RT-21..RT-23 (F-090): null when the route is not one of them or its params do not parse. */
function trainerScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  const relationship = parseUuid(params.relatieId ?? '');
  if (!relationship.ok) return <NotFound />;
  switch (routeId) {
    case 'RT-21':
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-090']}>
          <ClientPage relationshipId={relationship.value} />
        </RouteGuard>
      );
    case 'RT-22': {
      const session = parseUuid(params.sesiuneId ?? '');
      if (!session.ok) return <NotFound />;
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-090']}>
          <ClientSession relationshipId={relationship.value} sessionId={session.value} />
        </RouteGuard>
      );
    }
    case 'RT-23': {
      if (!__FEATURE_F_017__) return null;
      const date = parseCivilDate(params.data ?? '');
      if (!date.ok) return <NotFound />;
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-090', 'F-017']}>
          <ClientFoodRoute relationshipId={relationship.value} date={date.value} />
        </RouteGuard>
      );
    }
    default:
      return null;
  }
}

function coachingScreen(routeId: string, params: Record<string, string>): ReactElement | null {
  // Every consent route sits under F-020; a build without it drops this module's screens and paths (T-201).
  if (!__FEATURE_F_020__) return null;
  if (__CARE_CIRCLE__ && routeId === 'RT-90') {
    return (
      <RouteGuard auth="signedIn" features={['F-020']}>
        <CircleRoute />
      </RouteGuard>
    );
  }
  if (__CARE_CIRCLE__ && routeId === 'RT-91') {
    return (
      <RouteGuard auth="signedIn" features={['F-020']}>
        <CircleEventsRoute circleId={params.cercId ?? ''} />
      </RouteGuard>
    );
  }
  switch (routeId) {
    case 'RT-17':
      return (
        <RouteGuard auth="signedIn" features={['F-020']}>
          <ConnectionsRoute />
        </RouteGuard>
      );
    case 'RT-18':
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-021']}>
          <SharingRoute relationshipId={params.relatieId ?? ''} />
        </RouteGuard>
      );
    case 'RT-151':
      return __FEATURE_F_021__ && __FEATURE_F_064__ ? (
        <RouteGuard auth="signedIn" features={['F-020', 'F-021', 'F-064']}>
          <WithBack parent="/conexiuni">
            <SharingOverviewScreen
              data={sharingOverviewData}
              sharingHref={(id) => href(`/conexiuni/antrenor/${encodeURIComponent(id)}`)}
            />
          </WithBack>
        </RouteGuard>
      ) : null;
    case 'RT-19':
      return (
        <RouteGuard auth="signedIn" features={['F-020']}>
          <InviteRoute />
        </RouteGuard>
      );
    case 'RT-20':
      return (
        <RouteGuard auth="signedIn" features={['F-020', 'F-067']}>
          <PendingRoute />
        </RouteGuard>
      );
    case 'RT-24':
      return (
        <RouteGuard auth="any" features={['F-020']}>
          <InvitationRoute />
        </RouteGuard>
      );
    case 'RT-21':
    case 'RT-22':
    case 'RT-23':
      return __FEATURE_F_090__ ? trainerScreen(routeId, params) : null;
    case 'RT-126':
    case 'RT-127':
    case 'RT-128':
      return __FEATURE_F_011__ ? planScreen(routeId, params) : null;
    case 'RT-45':
      return __FEATURE_F_090__ && __FEATURE_F_098__ ? (
        <RouteGuard auth="signedIn" features={['F-020', 'F-090', 'F-098']}>
          <WithBack parent="/conexiuni">
            <TrainerHome />
          </WithBack>
        </RouteGuard>
      ) : null;
    default:
      return null;
  }
}

/** The lazily loaded coaching route (App.tsx, G-092): the screen of a coaching route id, SCR-003 otherwise. */
export function CoachingRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  return coachingScreen(routeId, params) ?? <NotFound />;
}
