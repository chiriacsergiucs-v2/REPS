// Community recipe posts (Task 464, PF-059): the typed values and the rules a screen checks before it sends. The database
// checks the same rules and decides who reads and writes (ADR-009). A post holds its own text and no journal value.
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

/** The longest texts, in characters; equal to the checks of 20261231810000 and 20261231910000. */
export const POST_MAX = { authorName: 100, title: 100, body: 4000 } as const;
export const COMMENT_MAX = 2000;
export const REPORT_REASON_MAX = 1000;

export type PostField = keyof typeof POST_MAX;
/** `authorName` is typed for the post; it is never copied from the private display name. */
export type PostText = Record<PostField, string>;
export const EMPTY_POST_TEXT: PostText = { authorName: '', title: '', body: '' };

export type PostStatus = 'draft' | 'published' | 'hidden';

/** A published post as anyone reads it. `authorHandle` names no account. */
export type PublishedPost = PostText & { postId: Uuid; authorHandle: Uuid; publishedAt: Instant };

/** One of the signed-in account's own posts, in any state. */
export type OwnPost = PostText & { postId: Uuid; status: PostStatus; revision: number; updatedAt: Instant };

/** A comment of a published post. It names no account. */
export type PostComment = {
  commentId: Uuid;
  body: string;
  createdAt: Instant;
  /** The reader wrote it. */
  mine: boolean;
  /** The post's author wrote it. */
  byAuthor: boolean;
};

/** What the signed-in account saved, follows and reported. */
export type CommunityViewer = {
  savedPostIds: ReadonlyArray<Uuid>;
  followedHandles: ReadonlyArray<Uuid>;
  reportedPostIds: ReadonlyArray<Uuid>;
};

export type CommunityProblemKey = 'community.error.required' | 'community.error.tooLong';
export type PostProblem = Invalid<PostField> & { code: 'required' | 'too_long'; messageKey: CommunityProblemKey };

/** Characters as the database counts them (code points). */
const lengthOf = (text: string): number => [...text].length;

/**
 * The texts to send, without surrounding white space, or every field that cannot be saved. A text over its limit is
 * refused, never cut (QG-15). Only publishing needs a title and a body.
 */
export function checkPost(text: PostText, publish: boolean): Result<PostText, PostProblem[]> {
  const trimmed = { ...EMPTY_POST_TEXT };
  const problems: PostProblem[] = [];
  for (const field of Object.keys(POST_MAX) as PostField[]) {
    trimmed[field] = text[field].trim();
    if (lengthOf(trimmed[field]) > POST_MAX[field]) {
      problems.push({ kind: 'invalid', field, code: 'too_long', messageKey: 'community.error.tooLong' });
    } else if (publish && field !== 'authorName' && trimmed[field] === '') {
      problems.push({ kind: 'invalid', field, code: 'required', messageKey: 'community.error.required' });
    }
  }
  return problems.length > 0 ? err(problems) : ok(trimmed);
}

/** A comment (required) or a report reason (optional), trimmed, or the key of what is wrong. */
export function checkShortText(text: string, max: number, required: boolean): Result<string, CommunityProblemKey> {
  const trimmed = text.trim();
  if (required && trimmed === '') return err('community.error.required');
  return lengthOf(trimmed) > max ? err('community.error.tooLong') : ok(trimmed);
}

export type CommunityFailureKey =
  | 'community.error.offline'
  | 'community.error.unconfirmed'
  | 'community.error.signedOut'
  | 'community.error.gone'
  | 'community.error.changed'
  | 'community.error.invalid'
  | 'community.error.failed';

const FAILURE_KEYS: Readonly<Record<string, CommunityFailureKey>> = {
  offline: 'community.error.offline',
  unconfirmed: 'community.error.unconfirmed',
  unauthenticated: 'community.error.signedOut',
  not_found: 'community.error.gone',
  stale_revision: 'community.error.changed',
  invalid: 'community.error.invalid',
};

/** The message of a refused or failed command; every other kind has the general one. */
export const communityFailureKey = (kind: string): CommunityFailureKey =>
  FAILURE_KEYS[kind] ?? 'community.error.failed';

/** A post as the feed lists it: without the text. */
export type PostSummary = Omit<PublishedPost, 'body'>;

/** Where the next page starts: the last row's time and id. */
export type PageCursor = { at: Instant; id: Uuid };

/** One page of a list; `next` is null at the end. */
export type Page<T> = { rows: T[]; next: PageCursor | null };
