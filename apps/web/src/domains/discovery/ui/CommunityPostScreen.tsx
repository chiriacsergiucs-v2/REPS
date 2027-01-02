// SCR-149 Community post (Task 465, PF-059): a published recipe. A signed-out visitor reads the post only; a signed-in
// account reads and writes comments, saves, follows the author and reports. A post that is hidden, deleted or blocked
// looks like one that never existed.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { formatDateTime, t } from '@reps/i18n';
import { formatCount, tCommunity } from '@reps/i18n/screens-s2';
import type { CommunityData } from '@reps/domain-discovery/data';
import {
  checkShortText,
  COMMENT_MAX,
  REPORT_REASON_MAX,
  type CommunityViewer,
  type OwnPost,
  type PageCursor,
  type PostComment,
  type PublishedPost,
} from '@reps/domain-discovery/model';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { ok } from '@reps/shared/result';
import {
  Button,
  Dialog,
  EmptyState,
  focusFirstInvalid,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useDiscardGuard,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { useCommunityCommand } from './use-community-command.ts';
import { MoreRows, usePaged } from './use-paged.tsx';
import './discovery.css';

export interface CommunityPostScreenProps {
  data: CommunityData;
  postId: Uuid;
  /** Null for a signed-out visitor. */
  accountId: AccountId | null;
  editHref: (postId: string) => string;
  signInHref: string;
}

type Shown = {
  post: PublishedPost | null;
  viewer: CommunityViewer | null;
  own: OwnPost | null;
};

const checkText = (key: 'community.error.required' | 'community.error.tooLong', max: number): string =>
  key === 'community.error.tooLong' ? tCommunity(key, { max: String(max) }) : tCommunity(key);

export function CommunityPostScreen(props: CommunityPostScreenProps): ReactElement {
  const { data, postId, accountId } = props;
  const read = useCallback(async () => {
    const post = await data.getPost({ postId });
    if (!post.ok) return post;
    if (!accountId) return ok<Shown>({ post: post.value, viewer: null, own: null });
    const [viewer, own] = await Promise.all([data.getViewer({ accountId }), data.listOwnPosts({ accountId })]);
    if (!viewer.ok) return viewer;
    if (!own.ok) return own;
    return ok<Shown>({
      post: post.value,
      viewer: viewer.value,
      own: own.value.find((p) => p.postId === postId) ?? null,
    });
  }, [data, postId, accountId]);
  const [state, reload] = useLoad(read);
  const shown = state.status === 'ready' ? state.value : null;
  return (
    <div className="screen discovery">
      <ScreenTitle>{shown?.post?.title || tCommunity('community.post.title')}</ScreenTitle>
      {state.status === 'loading' ? <LoadingState rows={4} /> : null}
      {state.status === 'error' ? <ReadError text={readFailureText(state.error)} onRetry={reload} /> : null}
      {shown && !shown.post ? <EmptyState text={tCommunity('community.post.gone')} /> : null}
      {shown && !shown.post && shown.own ? (
        <a className="link link--standalone" href={props.editHref(postId)}>
          {tCommunity('community.post.edit')}
        </a>
      ) : null}
      {shown?.post ? <Post {...props} post={shown.post} shown={shown} reload={reload} /> : null}
    </div>
  );
}

function Post({
  data,
  accountId,
  editHref,
  signInHref,
  post,
  shown,
  reload,
}: CommunityPostScreenProps & { post: PublishedPost; shown: Shown; reload: () => void }): ReactElement {
  const { viewer, own } = shown;
  const { postId, authorHandle } = post;
  const readComments = useCallback(
    async (after: PageCursor | null, size: number) =>
      accountId ? data.listComments({ postId, after, size }) : ok({ rows: [] as PostComment[], next: null }),
    [data, postId, accountId],
  );
  const [comments, commentList] = usePaged(readComments, (c) => c.commentId);
  // Comments sent from here, shown until a loaded page holds them: a new one sorts last, past the first pages.
  const [sent, setSent] = useState<PostComment[]>([]);
  const loaded = comments.state.status === 'ready' ? comments.state : null;
  const rows = loaded
    ? [...loaded.rows, ...sent.filter((s) => !loaded.rows.some((c) => c.commentId === s.commentId))]
    : [];
  const toast = useToast();
  const { run, running, failure } = useCommunityCommand(accountId);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState<string | null>(null);
  const discard = useDiscardGuard(comment.trim() !== '');
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string | null>(null);
  // A refused comment or report moves to its field, which reads the error out.
  const commentBox = useRef<HTMLElement>(null);
  const reasonBox = useRef<HTMLDivElement>(null);
  const saved = viewer?.savedPostIds.includes(postId) ?? false;
  const followed = viewer?.followedHandles.includes(authorHandle) ?? false;
  const reported = viewer?.reportedPostIds.includes(postId) ?? false;
  // A report removes the button that holds focus, so the confirmation takes it (not on a post reported earlier).
  const confirmation = useRef<HTMLParagraphElement>(null);
  const wasReported = useRef(reported);
  useEffect(() => {
    if (reported && !wasReported.current) confirmation.current?.focus();
    wasReported.current = reported;
  }, [reported]);

  const toggleSaved = async () => {
    const input = { postId, saved: !saved };
    const result = await run('save', 'discovery_save_post', input, (operationId) =>
      data.setSaved(input, { operationId }),
    );
    if (result) reload();
  };
  const toggleFollowed = async () => {
    const input = { authorHandle, following: !followed };
    const result = await run('follow', 'discovery_follow_author', input, (operationId) =>
      data.setFollowing(input, { operationId }),
    );
    if (result) reload();
  };
  const send = async () => {
    const checked = checkShortText(comment, COMMENT_MAX, true);
    setCommentError(checked.ok ? null : checkText(checked.error, COMMENT_MAX));
    if (!checked.ok) {
      setTimeout(() => focusFirstInvalid(commentBox.current), 0);
      return;
    }
    const input = { postId, body: checked.value };
    const result = await run('comment', 'discovery_comment_post', input, (operationId) =>
      data.comment(input, { operationId }),
    );
    if (result?.ok) {
      const { commentId } = result.value;
      const createdAt = new Date().toISOString() as Instant;
      setSent((prev) => [...prev, { commentId, body: input.body, createdAt, mine: true, byAuthor: own !== null }]);
      setComment('');
    }
    if (result) {
      reload();
      comments.reload();
    }
  };
  const report = async () => {
    const checked = checkShortText(reason, REPORT_REASON_MAX, false);
    setReasonError(checked.ok ? null : checkText(checked.error, REPORT_REASON_MAX));
    if (!checked.ok) {
      setTimeout(() => focusFirstInvalid(reasonBox.current), 0);
      return;
    }
    setReporting(false);
    const input = { postId, reason: checked.value };
    const result = await run('report', 'discovery_report_post', input, (operationId) =>
      data.report(input, { operationId }),
    );
    if (result?.ok) toast.show({ text: tCommunity('community.report.done'), tone: 'ok' });
    if (result) reload();
  };
  const commenter = (c: PostComment) =>
    tCommunity(
      c.mine ? 'community.comments.you' : c.byAuthor ? 'community.comments.author' : 'community.comments.other',
    );

  return (
    <>
      <p className="field__hint">
        {[post.authorName || tCommunity('community.anonymous'), formatDateTime(post.publishedAt)].join(' · ')}
      </p>
      <p className="discovery__text">{post.body}</p>
      <p className="field__hint">{tCommunity('community.unverified')}</p>
      {!accountId ? (
        <a className="link link--standalone" href={signInHref}>
          {tCommunity('community.signIn')}
        </a>
      ) : (
        <>
          <div className="discovery__actions">
            <Button
              variant="secondary"
              onPress={() => void toggleSaved()}
              busy={running === 'save'}
              locked={running !== null}
            >
              {tCommunity(saved ? 'community.post.unsave' : 'community.post.save')}
            </Button>
            {own ? null : (
              <>
                <Button
                  variant="secondary"
                  onPress={() => void toggleFollowed()}
                  busy={running === 'follow'}
                  locked={running !== null}
                >
                  {tCommunity(followed ? 'community.post.unfollow' : 'community.post.follow')}
                </Button>
                {reported ? null : (
                  <Button
                    variant="text"
                    onPress={() => setReporting(true)}
                    busy={running === 'report'}
                    locked={running !== null}
                  >
                    {tCommunity('community.post.report')}
                  </Button>
                )}
              </>
            )}
          </div>
          <p ref={confirmation} role="status" tabIndex={-1}>
            {reported ? tCommunity('community.post.reported') : null}
          </p>
          {own ? (
            <a className="link link--standalone" href={editHref(postId)}>
              {tCommunity('community.post.edit')}
            </a>
          ) : null}
          {failure ? (
            <p className="field__error" role="alert">
              {failure}
            </p>
          ) : null}
          <section ref={commentBox} className="discovery__section">
            {comments.state.status === 'loading' ? <LoadingState rows={2} /> : null}
            {comments.state.status === 'error' ? (
              <ReadError text={readFailureText(comments.state.error)} onRetry={comments.reload} />
            ) : null}
            {loaded ? (
              <>
                {/* With more to load the total is not known: "20+". */}
                <h2>
                  {tCommunity('community.comments.title', {
                    count: formatCount(rows.length) + (loaded.next ? '+' : ''),
                  })}
                </h2>
                {rows.length === 0 ? <p>{tCommunity('community.comments.empty')}</p> : null}
                <ul ref={commentList} className="discovery__list">
                  {rows.map((c) => (
                    <li key={c.commentId} tabIndex={-1}>
                      <p className="field__hint">{[commenter(c), formatDateTime(c.createdAt)].join(' · ')}</p>
                      <p className="discovery__text">{c.body}</p>
                    </li>
                  ))}
                </ul>
                <MoreRows paged={comments} />
              </>
            ) : null}
            <TextField
              label={tCommunity('community.comments.label')}
              value={comment}
              onChange={(value) => {
                setComment(value);
                setCommentError(null);
              }}
              multiline
              readOnly={running !== null}
              {...(commentError ? { error: commentError } : {})}
            />
            <Button
              variant="primary"
              onPress={() => void send()}
              busy={running === 'comment'}
              locked={running !== null}
            >
              {tCommunity('community.comments.send')}
            </Button>
          </section>
        </>
      )}
      <Dialog
        open={reporting}
        title={tCommunity('community.report.title')}
        onClose={() => setReporting(false)}
        footer={
          <>
            <Button variant="secondary" onPress={() => setReporting(false)}>
              {t('action.cancel')}
            </Button>
            <Button variant="primary" onPress={() => void report()}>
              {tCommunity('community.report.send')}
            </Button>
          </>
        }
      >
        <div ref={reasonBox}>
          <TextField
            label={tCommunity('community.report.reason')}
            value={reason}
            onChange={(value) => {
              setReason(value);
              setReasonError(null);
            }}
            multiline
            {...(reasonError ? { error: reasonError } : {})}
          />
        </div>
      </Dialog>
      {discard}
    </>
  );
}
