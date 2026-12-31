// SCR-150 Recipe composer (Task 465, PF-059): write a new recipe or edit one's own. It loads only the account's own
// posts, so nobody else's can be hidden or deleted here; the database checks the same (ADR-009). A save over a newer
// version keeps the typed text and lets the person choose (BR-020).
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tCommunity } from '@reps/i18n/screens-s2';
import type { CommunityData } from '@reps/domain-discovery/data';
import {
  checkPost,
  EMPTY_POST_TEXT,
  POST_MAX,
  type OwnPost,
  type PostField,
  type PostProblem,
  type PostText,
} from '@reps/domain-discovery/model';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  Button,
  ConfirmDialog,
  ConflictPanel,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  StatusTag,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { useCommunityCommand } from './use-community-command.ts';
import './discovery.css';

export interface PostComposerScreenProps {
  data: CommunityData;
  accountId: AccountId;
  /** Null for a new recipe. */
  postId: Uuid | null;
  /** Called after a recipe was saved, hidden or deleted. */
  onDone: () => void;
}

export function PostComposerScreen(props: PostComposerScreenProps): ReactElement {
  const { data, accountId, postId } = props;
  const read = useCallback(async () => {
    if (!postId) return ok<OwnPost | null>(null);
    const own = await data.listOwnPosts({ accountId });
    return own.ok ? ok(own.value.find((p) => p.postId === postId) ?? null) : own;
  }, [data, accountId, postId]);
  // No refetch on focus: it would compete with the text being typed; a newer version is met at the next save.
  const [post, reload] = useLoad(read, { refocus: false });
  return (
    <div className="screen discovery">
      <ScreenTitle>{tCommunity(postId ? 'community.composer.editTitle' : 'community.composer.newTitle')}</ScreenTitle>
      {post.status === 'loading' ? <LoadingState rows={4} /> : null}
      {post.status === 'error' ? <ReadError text={readFailureText(post.error)} onRetry={reload} /> : null}
      {post.status === 'ready' && postId && !post.value ? (
        <EmptyState text={tCommunity('community.post.gone')} />
      ) : null}
      {post.status === 'ready' && (!postId || post.value) ? <Composer {...props} initial={post.value} /> : null}
    </div>
  );
}

type Action = 'publish' | 'draft' | 'hide' | 'delete';

const textOf = (post: PostText): PostText => ({ authorName: post.authorName, title: post.title, body: post.body });
const sameText = (a: PostText, b: PostText): boolean =>
  a.authorName.trim() === b.authorName.trim() && a.title.trim() === b.title.trim() && a.body.trim() === b.body.trim();

const FIELDS: ReadonlyArray<{ field: PostField; multiline: boolean }> = [
  { field: 'authorName', multiline: false },
  { field: 'title', multiline: false },
  { field: 'body', multiline: true },
];

function Composer({
  data,
  accountId,
  onDone,
  initial,
}: PostComposerScreenProps & { initial: OwnPost | null }): ReactElement {
  const toast = useToast();
  const { run, running, failure } = useCommunityCommand(accountId);
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState<PostText>(initial ? textOf(initial) : EMPTY_POST_TEXT);
  const [problems, setProblems] = useState<PostProblem[]>([]);
  const [confirming, setConfirming] = useState(false);
  /** The action that met a newer version, so "apply again" repeats that action and no other. */
  const [conflict, setConflict] = useState<{ action: Action; current: OwnPost } | null>(null);
  const [hiding, setHiding] = useState(false);
  const [done, setDone] = useState(false);
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const discard = useDiscardGuard(!done && !sameText(text, saved ? textOf(saved) : EMPTY_POST_TEXT));
  // Leave after the render that dropped the discard guard.
  useEffect(() => {
    if (done) onDone();
  }, [done, onDone]);
  const published = saved?.status === 'published';
  // Hiding sends no text and leaves the screen: unsaved edits are asked about first.
  const dirty = saved !== null && !sameText(text, textOf(saved));

  const finish = (message: 'published' | 'saved' | 'hidden' | 'deleted') => {
    toast.show({ text: tCommunity(`community.done.${message}`), tone: 'ok' });
    setDone(true);
  };
  /** A newer version: read it, so the person can choose between it and the typed text. */
  const meet = async (action: Action) => {
    const own = await data.listOwnPosts({ accountId });
    const current = own.ok ? own.value.find((p) => p.postId === saved?.postId) : undefined;
    if (!current) return;
    setSaved(current);
    setConflict({ action, current });
  };

  const save = async (publish: boolean, base: OwnPost | null) => {
    const checked = checkPost(text, publish);
    setProblems(checked.ok ? [] : checked.error);
    if (!checked.ok) return refused();
    const input = {
      postId: base?.postId ?? null,
      text: checked.value,
      publish,
      baseRevision: base?.revision ?? null,
    };
    const result = await run(publish ? 'publish' : 'draft', 'discovery_publish_post', input, (operationId) =>
      data.savePost(input, { operationId }),
    );
    if (result?.ok) finish(publish ? 'published' : 'saved');
    else if (result && result.error.kind === 'stale_revision') await meet(publish ? 'publish' : 'draft');
  };

  const hide = async (base: OwnPost | null) => {
    if (!base) return;
    const input = { postId: base.postId, baseRevision: base.revision };
    const result = await run('hide', 'discovery_hide_post', input, (operationId) =>
      data.hidePost(input, { operationId }),
    );
    if (result?.ok) finish('hidden');
    else if (result && result.error.kind === 'stale_revision') await meet('hide');
  };

  const remove = async (base: OwnPost | null) => {
    if (!base) return;
    const input = { postId: base.postId, baseRevision: base.revision };
    const result = await run('delete', 'discovery_delete_post', input, (operationId) =>
      data.deletePost(input, { operationId }),
    );
    if (result?.ok) finish('deleted');
    else if (result && result.error.kind === 'stale_revision') await meet('delete');
  };

  const errorOf = (field: PostField): { error?: string } => {
    const problem = problems.find((p) => p.field === field);
    if (!problem) return {};
    const key = problem.messageKey as 'community.error.required' | 'community.error.tooLong';
    return {
      error: key === 'community.error.tooLong' ? tCommunity(key, { max: String(POST_MAX[field]) }) : tCommunity(key),
    };
  };
  const locked = running !== null || done;

  return (
    <>
      <p>{tCommunity('community.audience')}</p>
      {saved ? (
        <p>
          <StatusTag tone={published ? 'ok' : 'neutral'} text={tCommunity(`community.status.${saved.status}`)} />
        </p>
      ) : null}
      <div ref={box} className="discovery__section">
        {FIELDS.map(({ field, multiline }) => (
          <TextField
            key={field}
            label={tCommunity(`community.field.${field}`)}
            value={text[field]}
            onChange={(value) => {
              setText((before) => ({ ...before, [field]: value }));
              setProblems((before) => before.filter((p) => p.field !== field));
            }}
            multiline={multiline}
            readOnly={locked || conflict !== null}
            {...(field === 'authorName' ? { hint: tCommunity('community.field.authorNameHint') } : {})}
            {...errorOf(field)}
          />
        ))}
      </div>
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      {conflict ? (
        <ConflictPanel
          current={<Pane text={conflict.current} />}
          mine={<Pane text={text} />}
          onReapply={() => {
            const { action, current } = conflict;
            setConflict(null);
            if (action === 'hide') void hide(current);
            else if (action === 'delete') void remove(current);
            else void save(action === 'publish', current);
          }}
          onDrop={() => {
            setText(textOf(conflict.current));
            setProblems([]);
            setConflict(null);
          }}
        />
      ) : (
        <div className="discovery__actions">
          <Button variant="primary" onPress={() => void save(true, saved)} busy={running === 'publish'} locked={locked}>
            {tCommunity(published ? 'community.composer.saveChanges' : 'community.composer.publish')}
          </Button>
          {published ? (
            <Button
              variant="secondary"
              onPress={() => (dirty ? setHiding(true) : void hide(saved))}
              busy={running === 'hide'}
              locked={locked}
            >
              {tCommunity('community.composer.hide')}
            </Button>
          ) : (
            <Button
              variant="secondary"
              onPress={() => void save(false, saved)}
              busy={running === 'draft'}
              locked={locked}
            >
              {tCommunity('community.composer.saveDraft')}
            </Button>
          )}
          {saved ? (
            <Button variant="danger" onPress={() => setConfirming(true)} busy={running === 'delete'} locked={locked}>
              {tCommunity('community.composer.delete')}
            </Button>
          ) : null}
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        title={tCommunity('community.composer.deleteTitle')}
        body={tCommunity('community.composer.deleteBody')}
        confirmLabel={tCommunity('community.composer.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          void remove(saved);
        }}
        onCancel={() => setConfirming(false)}
      />
      <ConfirmDialog
        open={hiding}
        title={tCommunity('community.composer.hideTitle')}
        body={tCommunity('community.composer.hideBody')}
        confirmLabel={tCommunity('community.composer.hide')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setHiding(false);
          void hide(saved);
        }}
        onCancel={() => setHiding(false)}
      />
      {discard}
    </>
  );
}

/** One side of a conflict. */
function Pane({ text }: { text: PostText }): ReactElement {
  return (
    <>
      {FIELDS.map(({ field }) => (
        <p key={field} className="discovery__text">
          <strong>{tCommunity(`community.field.${field}`)}</strong>
          <br />
          {text[field].trim() || '—'}
        </p>
      ))}
    </>
  );
}
