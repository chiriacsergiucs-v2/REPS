// The social screens mounted by route id (Task 406). Loaded on demand as its own route chunk (App.tsx, G-092); the
// adapter is taken here, not through the services, so it stays out of the start chunk (D-481).
import type { ReactElement } from 'react';
import { parseUuid } from '@reps/shared/ids';
import { FriendRequestScreen, FriendsListScreen, GroupScreen, socialData } from '../domains/social/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { PATHS } from './routes.ts';
import { SOCIAL_PATHS } from './routes-social.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';

function Screen({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement | null {
  const { account } = useServices();
  const { navigate } = useRouter();
  if (!account) return null;
  const toFriends = () => navigate(SOCIAL_PATHS.friends, { replace: true });
  if (routeId === 'RT-92') {
    return (
      <WithBack parent={PATHS.account}>
        <FriendsListScreen
          data={socialData}
          accountId={account.id}
          requestHref={href(SOCIAL_PATHS.request)}
          groupHref={(id) => href(SOCIAL_PATHS.group.replace(':grupId', encodeURIComponent(id)))}
        />
      </WithBack>
    );
  }
  if (routeId === 'RT-93') {
    return (
      <WithBack parent={SOCIAL_PATHS.friends}>
        <FriendRequestScreen data={socialData} accountId={account.id} onSent={toFriends} />
      </WithBack>
    );
  }
  const group = parseUuid(params.grupId ?? '');
  if (routeId !== 'RT-94' || !group.ok) return <NotFound />;
  return (
    <WithBack parent={SOCIAL_PATHS.friends}>
      <GroupScreen
        data={socialData}
        accountId={account.id}
        groupId={group.value}
        requestHref={href(SOCIAL_PATHS.request)}
        backHref={href(SOCIAL_PATHS.friends)}
        onLeft={toFriends}
      />
    </WithBack>
  );
}

export function SocialRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  if (!__FEATURE_F_139__) return <NotFound />;
  return (
    <RouteGuard auth="signedIn" features={['F-139']}>
      <Screen routeId={routeId} params={params} />
    </RouteGuard>
  );
}
