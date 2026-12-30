// SCR-148 Community feed (Task 465, PF-059): published recipes, newest first. A signed-in account can also narrow them to
// the saved ones or those of followed authors, and see its own posts in every state.
import { useCallback, type ReactElement } from 'react';
import { formatDateTime } from '@reps/i18n';
import { tCommunity } from '@reps/i18n/screens-s2';
import type { CommunityData } from '@reps/domain-discovery/data';
import type { CommunityViewer, OwnPost, PublishedPost } from '@reps/domain-discovery/model';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  ChoiceGroup,
  EmptyState,
  ListRow,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import './discovery.css';

const FILTERS = ['all', 'saved', 'followed', 'mine'] as const;
type Filter = (typeof FILTERS)[number];
const NO_VIEWER: CommunityViewer = { savedPostIds: [], followedHandles: [], reportedPostIds: [] };

export interface CommunityFeedScreenProps {
  data: CommunityData;
  /** Null for a signed-out visitor. */
  accountId: AccountId | null;
  /** The filter named by the address; anything else shows every post. */
  filter: string | null;
  onFilter: (filter: Filter) => void;
  postHref: (postId: string) => string;
  editHref: (postId: string) => string;
  composeHref: string;
  signInHref: string;
}

export function CommunityFeedScreen(props: CommunityFeedScreenProps): ReactElement {
  const { data, accountId, onFilter, postHref, editHref } = props;
  const filter: Filter = (accountId && FILTERS.find((f) => f === props.filter)) || 'all';
  const read = useCallback(async () => {
    const [posts, viewer, own] = await Promise.all([
      data.listPosts(),
      accountId ? data.getViewer({ accountId }) : Promise.resolve(ok(NO_VIEWER)),
      accountId ? data.listOwnPosts({ accountId }) : Promise.resolve(ok<OwnPost[]>([])),
    ]);
    if (!posts.ok) return posts;
    if (!viewer.ok) return viewer;
    if (!own.ok) return own;
    return ok({ posts: posts.value, viewer: viewer.value, own: own.value });
  }, [data, accountId]);
  const [feed, reload] = useLoad(read);

  const shown = (posts: ReadonlyArray<PublishedPost>, viewer: CommunityViewer) =>
    filter === 'saved'
      ? posts.filter((p) => viewer.savedPostIds.includes(p.postId))
      : filter === 'followed'
        ? posts.filter((p) => viewer.followedHandles.includes(p.authorHandle))
        : posts;

  const rows =
    feed.status !== 'ready'
      ? []
      : filter === 'mine'
        ? feed.value.own.map((post) => ({
            key: post.postId,
            to: editHref(post.postId),
            title: post.title || tCommunity('community.untitled'),
            meta: `${tCommunity(`community.status.${post.status}`)} · ${formatDateTime(post.updatedAt)}`,
          }))
        : shown(feed.value.posts, feed.value.viewer).map((post) => ({
            key: post.postId,
            to: postHref(post.postId),
            title: post.title,
            meta: `${post.authorName || tCommunity('community.anonymous')} · ${formatDateTime(post.publishedAt)}`,
          }));

  return (
    <div className="screen discovery">
      <ScreenTitle>{tCommunity('community.title')}</ScreenTitle>
      <p>{tCommunity('community.audience')}</p>
      {accountId ? (
        <>
          <a className="link link--standalone" href={props.composeHref}>
            {tCommunity('community.write')}
          </a>
          <ChoiceGroup
            legend={tCommunity('community.filter.label')}
            value={filter}
            options={FILTERS.map((value) => ({ value, label: tCommunity(`community.filter.${value}`) }))}
            onChange={onFilter}
          />
        </>
      ) : (
        <a className="link link--standalone" href={props.signInHref}>
          {tCommunity('community.signIn')}
        </a>
      )}
      {feed.status === 'loading' ? <LoadingState rows={4} /> : null}
      {feed.status === 'error' ? <ReadError text={readFailureText(feed.error)} onRetry={reload} /> : null}
      {feed.status === 'ready' && rows.length === 0 ? (
        <EmptyState text={tCommunity(`community.empty.${filter}`)} announced />
      ) : null}
      {rows.length > 0 ? (
        <ul className="discovery__list">
          {rows.map(({ key, ...row }) => (
            <li key={key}>
              <ListRow {...row} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
