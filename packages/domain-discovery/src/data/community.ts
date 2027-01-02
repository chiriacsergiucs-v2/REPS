// Community data (Task 464): published posts and the reader's own rows are read through the backend door, and every
// change goes through a command (C-PL-01). The database decides what each account sees (ADR-009). A command makes or
// changes something others may see, so none keeps a device record or is resent on its own (retryCommand). Nothing is
// logged (QG-05).
import { query, readError, retryCommand } from '@reps/backend';
import type { CommandError, ReadError as BackendReadError, RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type {
  CommunityViewer,
  OwnPost,
  Page,
  PageCursor,
  PostComment,
  PostStatus,
  PostSummary,
  PostText,
  PublishedPost,
} from '../model/community.ts';

type ReadResult<T> = Promise<Result<T, BackendReadError>>;
export type CommunityCommandError = CommandError<Invalid | NotFound | StaleRevision<never>>;
type Opts = Pick<RunOptions, 'operationId'>;
type CommandResult<T = unknown> = Promise<Result<T, CommunityCommandError>>;
export type SavedPost = { postId: Uuid; status: PostStatus; revision: number };
export type PostTarget = { postId: Uuid; baseRevision: number };
/** Which posts the feed asks for; absent means all of them. */
export type PostNarrow = { postIds: readonly Uuid[] } | { authorHandles: readonly Uuid[] };
export type PageRequest = { after: PageCursor | null; size: number };

export interface CommunityData {
  /** One page of the published posts the reader may see, newest first, without their text. */
  listPosts(input: PageRequest & { only?: PostNarrow }): ReadResult<Page<PostSummary>>;
  /** A published post; one that is absent, hidden or blocked answers the same null. */
  getPost(input: { postId: Uuid }): ReadResult<PublishedPost | null>;
  /** The signed-in account's own posts in every state, newest change first. */
  listOwnPosts(input: { accountId: AccountId }): ReadResult<OwnPost[]>;
  /** One page of a post's comments, oldest first. */
  listComments(input: PageRequest & { postId: Uuid }): ReadResult<Page<PostComment>>;
  getViewer(input: { accountId: AccountId }): ReadResult<CommunityViewer>;
  /** A new post when `postId` is null. `publish` false stores a draft. */
  savePost(
    input: { postId: Uuid | null; text: PostText; publish: boolean; baseRevision: number | null },
    opts: Opts,
  ): CommandResult<SavedPost>;
  hidePost(input: PostTarget, opts: Opts): CommandResult<SavedPost>;
  deletePost(input: PostTarget, opts: Opts): CommandResult;
  comment(input: { postId: Uuid; body: string }, opts: Opts): CommandResult<{ commentId: Uuid }>;
  setSaved(input: { postId: Uuid; saved: boolean }, opts: Opts): CommandResult;
  setFollowing(input: { authorHandle: Uuid; following: boolean }, opts: Opts): CommandResult;
  report(input: { postId: Uuid; reason: string }, opts: Opts): CommandResult;
}

const SUMMARY_COLUMNS = 'post_id, author_handle, author_name, title, published_at';
const POST_COLUMNS = `${SUMMARY_COLUMNS}, body`;
/** Ids in one `in.(…)` filter, so the request address stays short enough. */
const IDS_PER_READ = 100;
/** With the one extra row that tells whether more follow, a page stays under the server's row limit. */
const MAX_PAGE = 500;
type PostRow = {
  post_id: string;
  author_handle: string;
  author_name: string;
  title: string;
  body: string;
  published_at: string;
};
type OwnRow = {
  id: string;
  author_name: string;
  title: string;
  body: string;
  status: PostStatus;
  revision: number;
  updated_at: string;
};
type CommentRow = { comment_id: string; body: string; created_at: string; mine: boolean; by_author: boolean };

const toSummary = (row: Omit<PostRow, 'body'>): PostSummary => ({
  postId: row.post_id as Uuid,
  authorHandle: row.author_handle as Uuid,
  authorName: row.author_name,
  title: row.title,
  publishedAt: row.published_at as Instant,
});

// Plain code-unit order, which is the database's for these timestamps and ids (not the locale's).
const compare = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/**
 * One keyset page of a view ordered by a time and then a unique id, so a row added or removed between pages neither
 * repeats nor hides another one. A list of values is read in slices and merged.
 */
async function readPage<Row>(
  view: string,
  columns: string,
  at: keyof Row & string,
  id: keyof Row & string,
  ascending: boolean,
  { after, size }: PageRequest,
  equals: Readonly<Record<string, string>> = {},
  within?: { column: string; values: readonly string[] },
): ReadResult<{ rows: Row[]; next: PageCursor | null }> {
  const take = Math.min(size, MAX_PAGE);
  const slices: Array<Record<string, string | readonly string[]>> = [];
  if (!within) slices.push(equals);
  // An empty list makes no slice, so nothing is read: it never turns into "no filter".
  else
    for (let from = 0; from < within.values.length; from += IDS_PER_READ)
      slices.push({ ...equals, [within.column]: within.values.slice(from, from + IDS_PER_READ) });
  const answers = await Promise.all(
    slices.map((slice) =>
      query<Row>(
        view,
        columns,
        slice,
        undefined,
        [
          { column: at, ascending },
          { column: id, ascending },
        ],
        { from: 0, size: take + 1 },
        after ? { column: at, value: after.at, key: id, keyValue: after.id, ascending } : undefined,
      ),
    ),
  );
  const rows: Row[] = [];
  for (const answer of answers) {
    if (!answer.ok) return err(readError(answer.error));
    rows.push(...answer.value);
  }
  const way = ascending ? 1 : -1;
  rows.sort((a, b) => way * (compare(String(a[at]), String(b[at])) || compare(String(a[id]), String(b[id]))));
  const page = rows.slice(0, take);
  const last = page[page.length - 1];
  const next = rows.length > take && last ? { at: String(last[at]) as Instant, id: String(last[id]) as Uuid } : null;
  return ok({ rows: page, next });
}

const send = <T>(
  name: Parameters<typeof retryCommand>[0],
  input: Record<string, unknown>,
  opts: Opts,
): CommandResult<T> => retryCommand<T, Invalid | NotFound | StaleRevision<never>>(name, input, opts.operationId);

export const communityData: CommunityData = {
  async listPosts({ only, after, size }) {
    const page = await readPage<Omit<PostRow, 'body'>>(
      'discovery_published_posts',
      SUMMARY_COLUMNS,
      'published_at',
      'post_id',
      false,
      { after, size },
      {},
      only &&
        ('postIds' in only
          ? { column: 'post_id', values: only.postIds }
          : { column: 'author_handle', values: only.authorHandles }),
    );
    return page.ok ? ok({ rows: page.value.rows.map(toSummary), next: page.value.next }) : page;
  },

  async getPost({ postId }) {
    const rows = await query<PostRow>('discovery_published_posts', POST_COLUMNS, { post_id: postId });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    return ok(row ? { ...toSummary(row), body: row.body } : null);
  },

  async listOwnPosts({ accountId }) {
    const rows = await query<OwnRow>(
      'discovery_recipe_posts',
      'id, author_name, title, body, status, revision, updated_at',
      { account_id: accountId },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .map((row) => ({
          postId: row.id as Uuid,
          authorName: row.author_name,
          title: row.title,
          body: row.body,
          status: row.status,
          revision: row.revision,
          updatedAt: row.updated_at as Instant,
        }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    );
  },

  async listComments({ postId, after, size }) {
    const page = await readPage<CommentRow>(
      'discovery_post_comment_list',
      'comment_id, body, created_at, mine, by_author',
      'created_at',
      'comment_id',
      true,
      { after, size },
      { post_id: postId },
    );
    if (!page.ok) return page;
    return ok({
      rows: page.value.rows.map((row) => ({
        commentId: row.comment_id as Uuid,
        body: row.body,
        createdAt: row.created_at as Instant,
        mine: row.mine,
        byAuthor: row.by_author,
      })),
      next: page.value.next,
    });
  },

  async getViewer({ accountId }) {
    const mine = { account_id: accountId };
    const [saves, follows, reports] = await Promise.all([
      query<{ post_id: string }>('discovery_post_saves', 'post_id', mine),
      query<{ author_handle: string }>('discovery_follows', 'author_handle', mine),
      query<{ post_id: string }>('discovery_post_reports', 'post_id', mine),
    ]);
    if (!saves.ok) return err(readError(saves.error));
    if (!follows.ok) return err(readError(follows.error));
    if (!reports.ok) return err(readError(reports.error));
    return ok({
      savedPostIds: saves.value.map((row) => row.post_id as Uuid),
      followedHandles: follows.value.map((row) => row.author_handle as Uuid),
      reportedPostIds: reports.value.map((row) => row.post_id as Uuid),
    });
  },

  savePost({ postId, text, publish, baseRevision }, opts) {
    return send<SavedPost>(
      'discovery_publish_post',
      {
        p_post_id: postId,
        p_author_name: text.authorName,
        p_title: text.title,
        p_body: text.body,
        p_publish: publish,
        p_base_revision: baseRevision,
      },
      opts,
    );
  },
  hidePost: ({ postId, baseRevision }, opts) =>
    send<SavedPost>('discovery_hide_post', { p_post_id: postId, p_base_revision: baseRevision }, opts),
  deletePost: ({ postId, baseRevision }, opts) =>
    send('discovery_delete_post', { p_post_id: postId, p_base_revision: baseRevision }, opts),
  comment: ({ postId, body }, opts) => send('discovery_comment_post', { p_post_id: postId, p_body: body }, opts),
  setSaved: ({ postId, saved }, opts) => send('discovery_save_post', { p_post_id: postId, p_saved: saved }, opts),
  setFollowing: ({ authorHandle, following }, opts) =>
    send('discovery_follow_author', { p_author_handle: authorHandle, p_following: following }, opts),
  report: ({ postId, reason }, opts) => send('discovery_report_post', { p_post_id: postId, p_reason: reason }, opts),
};
