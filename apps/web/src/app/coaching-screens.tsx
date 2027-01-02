// The coaching screens mounted by route id (FLOW 12): the trainer's pages and the plans. Each case wraps its screen in a
// RouteGuard with its features. The client's food day (RT-23) is given by screens-coaching.tsx, which composes food.
import type { ComponentType, ReactElement } from 'react';
import { starterLinkPath } from '@reps/app-core/coaching';
import {
  AssignedWorkoutsScreen,
  AssignPlanScreen,
  coachingPlans,
  PlansScreen,
  PlansWithStarterLinks,
  starterLinks,
  StarterRoutineScreen,
} from '../domains/coaching/index.ts';
import { parseUuid, type Uuid } from '@reps/shared/ids';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { LoadingState, ReadError, readFailureText } from '../ui-kit/index.ts';
import { WithBack } from './BackButton.tsx';
import { ClientPage } from './ClientPage.tsx';
import { ClientSession } from './ClientSession.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { TrainerHome } from './dashboard/TrainerHome.tsx';
import { PLANS_PATH } from './routes-coaching.ts';
import { useClients } from './use-clients.ts';
import { href } from './router.tsx';
import { useServices } from './services.tsx';

export type ClientFoodRoute = ComponentType<{ relationshipId: Uuid; date: CivilDate }>;

/** RT-126..RT-128 SCR-126 (Task 1021): the trainer's plans, one plan's assignment and the client's assigned workouts. */
function PlansRoute(): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  const plans = {
    data: coachingPlans,
    accountId: account.id,
    assignHref: (planId: Uuid) => href(`${PLANS_PATH}/${planId}/atribuie`),
  };
  return (
    <WithBack parent="/conexiuni">
      {__FEATURE_F_066__ && __FEATURE_F_018__ ? (
        <PlansWithStarterLinks
          {...plans}
          links={starterLinks}
          linkOf={(token) => `${window.location.origin}${href(starterLinkPath(token))}`}
        />
      ) : (
        <PlansScreen {...plans} />
      )}
    </WithBack>
  );
}

/** RT-134 (F-066): a received starter routine; the copy is a routine, so it needs F-018. */
function StarterRoute({ token }: { token: string }): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  return (
    <WithBack parent="/antrenamente/rutine">
      <StarterRoutineScreen
        data={starterLinks}
        accountId={account.id}
        token={token}
        routinesHref={href('/antrenamente/rutine')}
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
        movable={__FEATURE_F_074__}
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

/** RT-21..RT-23 (F-090): null when the route is not one of them or its params do not parse. */
function trainerScreen(
  routeId: string,
  params: Record<string, string>,
  ClientFood: ClientFoodRoute,
): ReactElement | null {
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
          <ClientFood relationshipId={relationship.value} date={date.value} />
        </RouteGuard>
      );
    }
    default:
      return null;
  }
}

/** The screen of a coaching route id, or null. */
export function coachingScreen(
  routeId: string,
  params: Record<string, string>,
  ClientFood: ClientFoodRoute,
): ReactElement | null {
  if (__FEATURE_F_066__ && __FEATURE_F_018__ && routeId === 'RT-134') {
    return (
      <RouteGuard auth="signedIn" features={['F-066', 'F-018']}>
        <StarterRoute token={params.token ?? ''} />
      </RouteGuard>
    );
  }
  if (!__FEATURE_F_020__) return null;
  switch (routeId) {
    case 'RT-21':
    case 'RT-22':
    case 'RT-23':
      return __FEATURE_F_090__ ? trainerScreen(routeId, params, ClientFood) : null;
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
