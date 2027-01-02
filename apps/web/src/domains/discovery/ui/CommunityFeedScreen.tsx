// SCR-148 Community feed (Task 465, PF-059): published recipes, newest first. A signed-in account can also narrow them to
// the saved ones or those of followed authors, and see its own posts in every state.
import { useCallback, type ReactElement } from 'react';
import { formatDateTime } from '@reps/i18n';
import { tCommunity } from '@reps/i18n/screens-s2';
import type { CommunityData, PostNarrow } from '@reps/domain-discovery/data';
import type { PageCursor } from '@reps/domain-discovery/model';
import type { AccountId } from '@reps/shared/ids';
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
import { MoreRows, usePaged } from './use-paged.tsx';
import './discovery.css';

const FILTERS = ['all', 'saved', 'followed', 'mine'] as const;
type Filter = (typeof FILTERS)[number];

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
      {/* Keyed: an answer that arrives after the filter changed belongs to a list that is gone. */}
      {filter === 'mine' && accountId ? (
        <OwnList data={data} accountId={accountId} editHref={editHref} />
      ) : (
        <PublishedList key={filter} data={data} accountId={accountId} filter={filter} postHref={postHref} />
      )}
    </div>
  );
}

const emptyText = (filter: Filter): ReactElement => (
  <EmptyState text={tCommunity(`community.empty.${filter}`)} announced />
);

/** The account's own posts stay one read: one account's posts, refused as a whole past the server's row limit. */
function OwnList({
  data,
  accountId,
  editHref,
}: {
  data: CommunityData;
  accountId: AccountId;
  editHref: (postId: string) => string;
}): ReactElement {
  const read = useCallback(() => data.listOwnPosts({ accountId }), [data, accountId]);
  const [own, reload] = useLoad(read);
  if (own.status === 'loading') return <LoadingState rows={4} />;
  if (own.status === 'error') return <ReadError text={readFailureText(own.error)} onRetry={reload} />;
  if (own.value.length === 0) return emptyText('mine');
  return (
    <ul className="discovery__list">
      {own.value.map((post) => {
        const meta = `${tCommunity(`community.status.${post.status}`)} · ${formatDateTime(post.updatedAt)}`;
        return (
          <li key={post.postId}>
            <ListRow to={editHref(post.postId)} title={post.title || tCommunity('community.untitled')} meta={meta} />
          </li>
        );
      })}
    </ul>
  );
}

function PublishedList({
  data,
  accountId,
  filter,
  postHref,
}: {
  data: CommunityData;
  accountId: AccountId | null;
  filter: Filter;
  postHref: (postId: string) => string;
}): ReactElement {
  // "Saved" and "followed" narrow the read itself, so a page is never empty while a later one has matches.
  const read = useCallback(
    async (after: PageCursor | null, size: number) => {
      let only: PostNarrow | undefined;
      if (accountId && (filter === 'saved' || filter === 'followed')) {
        const viewer = await data.getViewer({ accountId });
        if (!viewer.ok) return viewer;
        only =
          filter === 'saved' ? { postIds: viewer.value.savedPostIds } : { authorHandles: viewer.value.followedHandles };
      }
      return data.listPosts({ after, size, ...(only ? { only } : {}) });
    },
    [data, accountId, filter],
  );
  const [posts, list] = usePaged(read, (post) => post.postId);
  if (posts.state.status === 'loading') return <LoadingState rows={4} />;
  if (posts.state.status === 'error')
    return <ReadError text={readFailureText(posts.state.error)} onRetry={posts.reload} />;
  if (posts.state.rows.length === 0) return emptyText(filter);
  return (
    <>
      <ul ref={list} className="discovery__list">
        {posts.state.rows.map((post) => {
          const meta = `${post.authorName || tCommunity('community.anonymous')} · ${formatDateTime(post.publishedAt)}`;
          return (
            <li key={post.postId}>
              <ListRow to={postHref(post.postId)} title={post.title} meta={meta} />
            </li>
          );
        })}
      </ul>
      <MoreRows paged={posts} />
    </>
  );
}
