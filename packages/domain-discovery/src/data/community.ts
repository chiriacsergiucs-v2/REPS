// Community data (Task 464): published posts and the reader's own rows are read through the backend door, and every
// change goes through a command (C-PL-01). The database decides what each account sees (ADR-009). A command makes or
// changes something others may see, so none keeps a device record or is resent on its own (retryCommand). Nothing is
// logged (QG-05).
import { query, queryAll, readError, retryCommand } from '@reps/backend';
import type { CommandError, ReadError as BackendReadError, RunOptions } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { CommunityViewer, OwnPost, PostComment, PostStatus, PostText, PublishedPost } from '../model/community.ts';

type ReadResult<T> = Promise<Result<T, BackendReadError>>;
export type CommunityCommandError = CommandError<Invalid | NotFound | StaleRevision<never>>;
type Opts = Pick<RunOptions, 'operationId'>;
type CommandResult<T = unknown> = Promise<Result<T, CommunityCommandError>>;
export type SavedPost = { postId: Uuid; status: PostStatus; revision: number };
export type PostTarget = { postId: Uuid; baseRevision: number };

export interface CommunityData {
  /** Every published post the reader may see, newest first. */
  listPosts(): ReadResult<PublishedPost[]>;
  /** A published post; one that is absent, hidden or blocked answers the same null. */
  getPost(input: { postId: Uuid }): ReadResult<PublishedPost | null>;
  /** The signed-in account's own posts in every state, newest change first. */
  listOwnPosts(input: { accountId: AccountId }): ReadResult<OwnPost[]>;
  listComments(input: { postId: Uuid }): ReadResult<PostComment[]>;
  getViewer(input: { accountId: AccountId }): ReadResult<CommunityViewer>;
  /** A new post when `postId` is null. `publish` false stores a draft. */
  savePost(
    input: { postId: Uuid | null; text: PostText; publish: boolean; baseRevision: number | null },
    opts: Opts,
  ): CommandResult<SavedPost>;
  hidePost(input: PostTarget, opts: Opts): CommandResult<SavedPost>;
  deletePost(input: PostTarget, opts: Opts): CommandResult;
  comment(input: { postId: Uuid; body: string }, opts: Opts): CommandResult;
  setSaved(input: { postId: Uuid; saved: boolean }, opts: Opts): CommandResult;
  setFollowing(input: { authorHandle: Uuid; following: boolean }, opts: Opts): CommandResult;
  report(input: { postId: Uuid; reason: string }, opts: Opts): CommandResult;
}

const POST_COLUMNS = 'post_id, author_handle, author_name, title, body, published_at';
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

const toPost = (row: PostRow): PublishedPost => ({
  postId: row.post_id as Uuid,
  authorHandle: row.author_handle as Uuid,
  authorName: row.author_name,
  title: row.title,
  body: row.body,
  publishedAt: row.published_at as Instant,
});

const send = <T>(
  name: Parameters<typeof retryCommand>[0],
  input: Record<string, unknown>,
  opts: Opts,
): CommandResult<T> => retryCommand<T, Invalid | NotFound | StaleRevision<never>>(name, input, opts.operationId);

export const communityData: CommunityData = {
  async listPosts() {
    const rows = await queryAll<PostRow>('discovery_published_posts', POST_COLUMNS, 'post_id');
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.map(toPost).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)));
  },

  async getPost({ postId }) {
    const rows = await query<PostRow>('discovery_published_posts', POST_COLUMNS, { post_id: postId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value[0] ? toPost(rows.value[0]) : null);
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

  async listComments({ postId }) {
    const rows = await query<CommentRow>(
      'discovery_post_comment_list',
      'comment_id, body, created_at, mine, by_author',
      { post_id: postId },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .map((row) => ({
          commentId: row.comment_id as Uuid,
          body: row.body,
          createdAt: row.created_at as Instant,
          mine: row.mine,
          byAuthor: row.by_author,
        }))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    );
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
