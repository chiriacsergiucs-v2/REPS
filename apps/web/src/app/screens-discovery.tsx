// The trainer profile screens mounted by route id (Task 499). Loaded on demand as its own route chunk (App.tsx, G-092);
// the adapter is taken here, not through the services, so it stays out of the start chunk (D-481).
import type { ReactElement } from 'react';
import { parseUuid } from '@reps/shared/ids';
import {
  discoveryData,
  ProfileEditorScreen,
  ShareLandingScreen,
  shareLinkData,
  TrainerProfileScreen,
} from '../domains/discovery/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { DISCOVERY_PATHS } from './routes-discovery.ts';
import { PATHS } from './routes.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';

const profileHref = (id: string): string => href(DISCOVERY_PATHS.profile.replace(':profilId', encodeURIComponent(id)));

function Screen({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement | null {
  const { account } = useServices();
  if (!account) return null;
  if (routeId === 'RT-96') {
    return (
      <WithBack parent={PATHS.account}>
        <ProfileEditorScreen
          data={discoveryData}
          accountId={account.id}
          profileHref={profileHref}
          origin={window.location.origin}
        />
      </WithBack>
    );
  }
  const profile = parseUuid(params.profilId ?? '');
  if (routeId !== 'RT-97' || !profile.ok) return <NotFound />;
  return (
    <WithBack parent={PATHS.account}>
      <TrainerProfileScreen data={discoveryData} profileId={profile.value} />
    </WithBack>
  );
}

/** RT-150: signed out, "sign in" comes back here (`next`); the visitor's "continue" opens the food day. */
function ShareLanding({ token }: { token: string }): ReactElement {
  const { account } = useServices();
  const { path, navigate } = useRouter();
  return (
    <ShareLandingScreen
      data={shareLinkData}
      token={token}
      signedIn={account !== null}
      signInHref={href(`${PATHS.signIn}?next=${encodeURIComponent(path)}`)}
      onContinued={() => navigate('/mancare')}
    />
  );
}

export function DiscoveryRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  if (__FEATURE_F_026__ && routeId === 'RT-150') {
    return (
      <RouteGuard auth="any" features={['F-026']}>
        <ShareLanding token={params.token ?? ''} />
      </RouteGuard>
    );
  }
  if (!__FEATURE_F_076__) return <NotFound />;
  return (
    <RouteGuard auth="signedIn" features={['F-076']}>
      <Screen routeId={routeId} params={params} />
    </RouteGuard>
  );
}
