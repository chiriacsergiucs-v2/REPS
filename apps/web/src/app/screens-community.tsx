// The community screens mounted by route id (Task 465). Loaded on demand as their own route chunk; the adapter is taken
// here, not through the services, so it stays out of the start chunk.
import type { ReactElement } from 'react';
import { parseUuid } from '@reps/shared/ids';
import {
  communityData,
  CommunityFeedScreen,
  CommunityPostScreen,
  PostComposerScreen,
} from '../domains/discovery/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { COMMUNITY_PATHS } from './routes-community.ts';
import { PATHS } from './routes.ts';
import { href, useRouter } from './router.tsx';
import { useServices } from './services.tsx';

const withId = (pattern: string, id: string): string => pattern.replace(':postareId', encodeURIComponent(id));
const postHref = (id: string): string => href(withId(COMMUNITY_PATHS.post, id));
const editHref = (id: string): string => href(withId(COMMUNITY_PATHS.edit, id));

function Screen({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement | null {
  const { account } = useServices();
  const { path, search, navigate } = useRouter();
  const accountId = account?.id ?? null;
  const signInHref = href(`${PATHS.signIn}?next=${encodeURIComponent(path)}`);
  if (routeId === 'RT-102') {
    const feed = (
      <CommunityFeedScreen
        key={accountId ?? ''}
        data={communityData}
        accountId={accountId}
        filter={new URLSearchParams(search).get('fila')}
        onFilter={(filter) => navigate(`${COMMUNITY_PATHS.feed}?fila=${filter}`, { replace: true, view: true })}
        postHref={postHref}
        editHref={editHref}
        composeHref={href(COMMUNITY_PATHS.compose)}
        signInHref={signInHref}
      />
    );
    return accountId ? <WithBack parent={PATHS.account}>{feed}</WithBack> : feed;
  }
  const postId = params.postareId === undefined ? null : parseUuid(params.postareId);
  if (postId && !postId.ok) return <NotFound />;
  if (routeId === 'RT-103' && postId) {
    return (
      <WithBack parent={COMMUNITY_PATHS.feed}>
        <CommunityPostScreen
          key={(accountId ?? '') + '/' + postId.value}
          data={communityData}
          postId={postId.value}
          accountId={accountId}
          editHref={editHref}
          signInHref={signInHref}
        />
      </WithBack>
    );
  }
  if (!accountId) return null;
  return (
    <WithBack parent={COMMUNITY_PATHS.feed}>
      <PostComposerScreen
        key={postId?.value ?? ''}
        data={communityData}
        accountId={accountId}
        postId={postId?.value ?? null}
        onDone={() => navigate(`${COMMUNITY_PATHS.feed}?fila=mine`, { replace: true })}
      />
    </WithBack>
  );
}

export function CommunityRoute({ routeId, params }: { routeId: string; params: Record<string, string> }): ReactElement {
  if (!__COMMUNITY__) return <NotFound />;
  return (
    <RouteGuard auth={routeId === 'RT-102' || routeId === 'RT-103' ? 'public' : 'signedIn'} features={[]}>
      <Screen routeId={routeId} params={params} />
    </RouteGuard>
  );
}
