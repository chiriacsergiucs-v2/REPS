// Production's `/conexiuni` route: consent's and coaching's screens, with the client's food day (RT-23) that coaching's
// trainer pages open from food. Returns SCR-003 for a route id neither owns.
import type { ReactElement } from 'react';
import { ClientFoodDayScreen, foodTrainerDayReviews, TrainerGoalForm } from '../domains/food/index.ts';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt, type CivilDate, deviceZone } from '@reps/shared/time';
import { LoadingState } from '../ui-kit/index.ts';
import { ConnectionError, DeniedScreen, useTrainerConnection } from './ClientPage.tsx';
import { coachingScreen } from './coaching-screens.tsx';
import { consentScreen } from './consent-screens.tsx';
import { NotFound } from './NotFound.tsx';
import { clientPath } from './routes-coaching.ts';
import { href, useBack, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { clientLabel } from './trainer-shared.ts';

/** RT-23 SCR-045 (WP-036): the client's food day, read only, no totals (BR-025). */
export function ClientFoodRoute({
  relationshipId,
  date,
}: {
  relationshipId: Uuid;
  date: CivilDate;
}): ReactElement | null {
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

/** The lazily loaded route (production.tsx, G-092). */
export function CoachingRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  // The guard stays here: passing ClientFoodRoute on would keep it in a build without F-020 (T-201).
  if (!__FEATURE_F_020__) return <NotFound />;
  return consentScreen(routeId, params) ?? coachingScreen(routeId, params, ClientFoodRoute) ?? <NotFound />;
}
