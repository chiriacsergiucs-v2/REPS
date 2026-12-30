// CMP-180 SessionCoachingPanel (components.md; F-022, F-069): the coaching slot of a session. Client mode (SCR-022)
// lists the trainers' notes with author, first publication time, "Editată" and the BR-029 label, and the client's own
// comments with a composer whose audience line is linked by aria-describedby (D-327). Trainer mode (SCR-044) lists the
// trainer's own notes with a composer that publishes ("Adaugă", [B:875]) and the client's comments with the author as
// "{label} ({email})" (UI-D27). The database decides every read and write (ADR-009); a denied publish is announced and
// the container clears the session (F-022 E1). One operation id per intended action, kept across retries (BR-019,
// AC-F022-05, RV3-016). Each mode shows only the parts whose feature is enabled (RV2-016).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { newOperationId, pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import {
  afterDialogClosed,
  Button,
  ConfirmDialog,
  ConflictPanel,
  EmptyState,
  LoadingState,
  readFailureText,
  StatusTag,
  TextField,
  useLeaveGuard,
  DiscardConfirm,
  useToast,
  useLoad,
  uniqueNames,
  useFocusAfterRemoval,
  useFocusWhenLost,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { CoachingData } from '@reps/domain-coaching/data';
import {
  checkText,
  failedSend,
  sendableText,
  TEXT_MAX_LENGTH,
  type CoachingError,
  type SessionComment,
  type SessionNote,
} from '@reps/domain-coaching/model';
import { commentAudienceText } from '@reps/app-core/coaching';
import { blockedTextReason, commandText, formatDateTime } from './shared.ts';
import './coaching.css';

export type CoachingFeatures = { notes: boolean; comments: boolean };

type Common = {
  data: CoachingData;
  accountId: AccountId;
  sessionId: Uuid;
  features: CoachingFeatures;
};

export type SessionCoachingPanelProps =
  | (Common & {
      mode: 'client';
      /** The account has an accepted connection as a client (the notes heading shows only then, RV3-032). */
      hasConnection: boolean;
      /** Names of the trainers the client shares workouts with now (commentAudience); empty = only her; null = unknown
       * (the connections could not be read): nothing is claimed and no comment is composed until the retry answers. */
      audience: string[] | null;
      audienceError?: { readonly kind: string } | undefined;
      onRetryAudience?: () => void;
    })
  | (Common & {
      mode: 'trainer';
      /** The session revision on screen when typing started (D-326). */
      sessionRevision: number;
      /** "{label} ({email})" of the client, the author line of her comments (UI-D27). */
      clientAuthor: string;
      /** A publish was denied: the container clears the client's session (F-022 E1). */
      onDenied(): void;
      /** No connection: what was read leaves the screen (ADR-011), the note being typed stays. */
      offline?: boolean;
    });

export function SessionCoachingPanel(props: SessionCoachingPanelProps): ReactElement | null {
  const { features } = props;
  if (!features.notes && !features.comments) return null;
  return (
    <div className="coaching">
      {features.notes ? props.mode === 'client' ? <ClientNotes {...props} /> : <TrainerNotes {...props} /> : null}
      {features.comments ? (
        props.mode === 'client' ? (
          <ClientComments {...props} />
        ) : props.offline ? null : (
          <TrainerComments {...props} />
        )
      ) : null}
    </div>
  );
}

/** A delete or an undo the server did not take; `retry` resends it with the same operation id. */
type Failure = { text: string; retry?: () => void };

// ---------------------------------------------------------------------------------------------------------------------
// One intended send: the text, the operation id kept across retries and the answer state.

type Send = { opId: OperationId; status: 'idle' | 'sending' | 'unconfirmed'; message: string | null };
const freshSend = (): Send => ({ opId: newOperationId(), status: 'idle', message: null });

function useSender<T>(
  run: (opId: OperationId) => Promise<Result<T, CommandError<CoachingError>>>,
  onDone: (value: T) => void,
  onDenied?: () => void,
  /** An edit was stale: the server's text and revision (BR-020). */
  onStale?: (current: T) => void,
): [Send, () => void, () => void] {
  const [send, setSend] = useState<Send>(freshSend);
  const inFlight = useRef(false);
  const go = useCallback(() => {
    if (inFlight.current) return; // a second press while sending is not a second intended action (UIAC-SCR044-04)
    inFlight.current = true;
    const opId = send.opId;
    const wasUnconfirmed = send.status === 'unconfirmed';
    setSend((s) => ({ ...s, status: 'sending', message: null }));
    void run(opId).then((answer) => {
      inFlight.current = false;
      if (answer.ok) {
        setSend(freshSend());
        onDone(answer.value);
      } else if (answer.error.kind === 'denied' && onDenied) {
        setSend(freshSend());
        onDenied();
      } else if (failedSend(answer.error.kind, wasUnconfirmed) !== 'refused') {
        // `unconfirmed` says so through the status; a held send also says why (failedSend).
        const message = answer.error.kind === 'unconfirmed' ? null : commandText(answer.error);
        setSend((s) => ({ ...s, status: 'unconfirmed', message }));
      } else if (answer.error.kind === 'stale_revision' && answer.error.current && onStale) {
        setSend(freshSend());
        onStale(answer.error.current as T);
      } else {
        setSend((s) => ({ ...s, opId: newOperationId(), status: 'idle', message: commandText(answer.error) }));
      }
    });
  }, [run, onDone, onDenied, onStale, send.opId, send.status]);
  const reset = useCallback(() => setSend(freshSend()), []);
  return [send, go, reset];
}

function SendState({ send, onRetry }: { send: Send; onRetry(): void }): ReactElement | null {
  const problem = send.message ? (
    <p className="field__error" role="alert">
      {send.message}
    </p>
  ) : null;
  if (send.status !== 'unconfirmed') return problem;
  return (
    <>
      <p className="coaching__status" role="status">
        <span>{t('state.unconfirmed')}</span>{' '}
        <Button variant="text" onPress={onRetry}>
          {t('action.retry')}
        </Button>
      </p>
      {problem}
    </>
  );
}

function Composer(props: {
  label: string;
  hint?: string;
  saveLabel: string;
  text: string;
  onText(v: string): void;
  send: Send;
  onSave(): void;
  onCancel?: (() => void) | undefined;
  /** The upper bound in code points (OPEN-401); none for session notes (out of scope of Tasks 124 and 126). */
  maxLength?: number;
  /** Set when the person opens the composer on a text: the field takes focus, again for another text. */
  focusKey?: string | undefined;
  /** Set after a stale edit: the server's text now, and how to drop the typed one. */
  conflict?: { current: string; onDrop(): void } | undefined;
}): ReactElement {
  const { label, hint, saveLabel, text, onText, send, onSave, onCancel, maxLength, focusKey, conflict } = props;
  const blocked = blockedTextReason(text, maxLength);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusKey) box.current?.querySelector('textarea')?.focus();
  }, [focusKey]);
  return (
    <div ref={box} className="coaching__composer">
      <TextField
        label={label}
        value={text}
        onChange={onText}
        multiline
        readOnly={send.status !== 'idle'}
        {...(hint ? { hint } : {})}
      />
      {conflict ? (
        <ConflictPanel
          current={<p>{conflict.current}</p>}
          mine={<p>{text}</p>}
          onReapply={onSave}
          onDrop={conflict.onDrop}
        />
      ) : (
        <div className="coaching__actions">
          <Button
            variant="primary"
            onPress={onSave}
            busy={send.status === 'sending'}
            {...(blocked !== undefined ? { blockedReason: blocked } : {})}
          >
            {saveLabel}
          </Button>
          {onCancel ? (
            <Button variant="text" onPress={onCancel}>
              {t('action.cancel')}
            </Button>
          ) : null}
        </div>
      )}
      <SendState send={send} onRetry={onSave} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Client mode (SCR-022)

function ClientNotes({ data, sessionId, hasConnection }: Common & { hasConnection: boolean }): ReactElement | null {
  const read = useCallback(() => data.listSessionNotes({ sessionId }), [data, sessionId]);
  const [notes, reload] = useLoad(read);
  const shown = useRef(new Set<string>());
  const record = useCallback(
    (noteId: Uuid) => {
      if (shown.current.has(noteId) || document.visibilityState !== 'visible') return;
      shown.current.add(noteId);
      void data.recordNoteDisplayed({ noteId });
    },
    [data],
  );
  if (notes.status === 'ready' && notes.value.length === 0 && !hasConnection) return null; // RV3-032
  return (
    <section className="coaching__section" aria-labelledby="coaching-notes">
      <h2 id="coaching-notes">{t('session.notes')}</h2>
      {notes.status === 'loading' ? <LoadingState rows={1} /> : null}
      {notes.status === 'error' ? <Retry onRetry={reload} error={notes.error} /> : null}
      {notes.status === 'ready' && notes.value.length === 0 ? <EmptyState text={t('session.noNotes')} /> : null}
      {notes.status === 'ready'
        ? notes.value.map((n) => <NoteArticle key={n.id} note={n} withAuthor onShown={record} />)
        : null}
    </section>
  );
}

function NoteArticle({
  note,
  withAuthor,
  onShown,
  action,
}: {
  note: SessionNote;
  withAuthor: boolean;
  onShown?: (id: Uuid) => void;
  action?: ReactElement;
}): ReactElement {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!onShown) return;
    const el = ref.current;
    // First foreground visibility records the F-013 event once (C-CH-04); without an observer, on render.
    if (!el || typeof IntersectionObserver === 'undefined') {
      onShown(note.id);
      return;
    }
    // A note that scrolled into view while the tab was hidden is recorded when the tab becomes visible (A4-13): the
    // observer fires once for it, and `onShown` ignores a hidden tab.
    let intersecting = false;
    const observer = new IntersectionObserver((seen) => {
      const last = seen[seen.length - 1];
      if (last) intersecting = last.isIntersecting;
      if (intersecting) onShown(note.id);
    });
    const onVisible = () => {
      if (intersecting && document.visibilityState === 'visible') onShown(note.id);
    };
    document.addEventListener('visibilitychange', onVisible);
    observer.observe(el);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      observer.disconnect();
    };
  }, [note.id, onShown]);
  const time = formatDateTime(note.firstPublishedAt); // the first publication time, also after an edit (UIAC-SCR022-02)
  return (
    <article ref={ref} className="coaching__item" tabIndex={-1} data-note={note.id}>
      <header className="coaching__meta">
        <span>
          {withAuthor ? t('note.meta', { author: note.authorName ?? note.authorEmail, datetime: time }) : time}
        </span>
        {note.editedAt ? <StatusTag tone="neutral" text={t('note.edited')} /> : null}
        {note.workoutChangedAfterNote ? <StatusTag tone="info" text={t('note.changedAfter')} /> : null}
      </header>
      <p className="coaching__body">{note.body}</p>
      {action ?? null}
    </article>
  );
}

function ClientComments({
  data,
  accountId,
  sessionId,
  audience,
  audienceError,
  onRetryAudience,
}: Extract<SessionCoachingPanelProps, { mode: 'client' }>): ReactElement {
  const toast = useToast();
  const read = useCallback(() => data.listSessionComments({ sessionId }), [data, sessionId]);
  const [comments, reload] = useLoad(read);
  const [open, setOpen] = useState<{ editing: SessionComment | null } | null>(null);
  const [text, setText] = useState('');
  const [conflict, setConflict] = useState<SessionComment | null>(null);
  // A delete or an undo the server did not take says why, instead of only reading again.
  const [failure, setFailure] = useState<Failure | null>(null);
  const unknown = audience === null;
  const visibleTo = commentAudienceText(audience);

  const run = useCallback(
    (operationId: OperationId) => {
      // A comment holds at most TEXT_MAX_LENGTH characters (OPEN-401, Task 126): the Save action stays aria-disabled
      // over the bound, and the server refuses the same (Invalid body too_long), never clamped (ADR-012).
      const check = checkText(text, TEXT_MAX_LENGTH);
      const body = check.kind === 'ok' ? check.text : '';
      const opts = { operationId, accountId };
      return open?.editing
        ? data.editSessionComment({ commentId: open.editing.id, baseRevision: open.editing.revision, body }, opts)
        : data.addSessionComment({ sessionId, body }, opts);
    },
    [data, accountId, sessionId, text, open],
  );
  const done = useCallback(() => {
    setOpen(null);
    setText('');
    setConflict(null);
    reload();
  }, [reload]);
  const stale = useCallback(
    (current: SessionComment) => {
      // The typed text stays; the next save names the current revision.
      setOpen({ editing: current });
      setConflict(current);
      reload();
    },
    [reload],
  );
  const [send, go, reset] = useSender(run, done, undefined, stale);
  // Leaving the page with comment text not saved asks first, as for a note (G-051).
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const release = useLeaveGuard(open !== null && text.trim() !== '' && text !== (open.editing?.body ?? ''), (proceed) =>
    setLeaving(() => proceed),
  );
  const close = () => {
    setOpen(null);
    setText('');
    setConflict(null);
  };
  /** Opens another comment in the composer; typed text is dropped only on a yes. */
  const edit = (c: SessionComment) => {
    const apply = () => {
      reset();
      setConflict(null);
      setText(c.body);
      setOpen({ editing: c });
    };
    if (open && text.trim() !== '' && text !== (open.editing?.body ?? '')) setLeaving(() => apply);
    else apply();
  };

  const watchRemoval = useFocusAfterRemoval();
  const heading = useRef<HTMLHeadingElement>(null);
  // The composer and the "add" button take each other's place.
  useFocusWhenLost(open !== null, () => heading.current);
  // Delete and undo: one operation id per intended action, kept while the answer is unknown (BR-019, ADR-010).
  const sending = useRef(new Set<Uuid>());
  const setDeleted = (c: SessionComment, deleted: boolean): void => {
    if (sending.current.has(c.id)) return;
    sending.current.add(c.id);
    setFailure(null);
    const input = { commentId: c.id, baseRevision: c.revision, deleted };
    const key = pendingKey(accountId, 'coaching_set_comment_deleted', c.id, String(c.revision));
    void runWithPending(key, input, (operationId) =>
      data.setSessionCommentDeleted(input, { operationId, accountId }),
    ).then((answer) => {
      sending.current.delete(c.id);
      reload();
      if (!answer.ok) {
        const kind = answer.error.kind;
        return setFailure(
          kind === 'unconfirmed' || kind === 'offline'
            ? {
                text: kind === 'unconfirmed' ? t('state.unconfirmed') : commandText(answer.error),
                retry: () => setDeleted(c, deleted),
              }
            : { text: commandText(answer.error) },
        );
      }
      if (!deleted) return;
      const removed = answer.value;
      toast.show({
        text: t('comment.deleted'),
        tone: 'info',
        action: { label: t('action.undoDelete'), onPress: () => setDeleted(removed, false) },
      });
    });
  };
  const remove = (c: SessionComment) => {
    watchRemoval(document.querySelector(`[data-comment="${c.id}"]`), () => heading.current);
    setDeleted(c, true);
  };

  const live = comments.status === 'ready' ? comments.value.filter((c) => c.deletedAt === null) : [];
  const names = uniqueNames(live.map((c) => formatDateTime(c.createdAt)));
  return (
    <section className="coaching__section" aria-labelledby="coaching-comments">
      <h2 ref={heading} id="coaching-comments" tabIndex={-1}>
        {t('session.comments')}
      </h2>
      {comments.status === 'loading' ? <LoadingState rows={1} /> : null}
      {comments.status === 'error' ? <Retry onRetry={reload} error={comments.error} /> : null}
      {failure ? (
        <>
          <p className="field__error" role="alert">
            {failure.text}
          </p>
          {failure.retry ? (
            <Button variant="text" onPress={failure.retry}>
              {t('action.retry')}
            </Button>
          ) : null}
        </>
      ) : null}
      {live.map((c, index) => (
        <article key={c.id} data-comment={c.id} className="coaching__item">
          <header className="coaching__meta">
            <span>{formatDateTime(c.createdAt)}</span>
            {c.editedAt ? <StatusTag tone="neutral" text={t('note.edited')} /> : null}
          </header>
          <p className="coaching__body">{c.body}</p>
          <div className="coaching__actions">
            <Button
              variant="text"
              locked={unknown || send.status !== 'idle'}
              accessibleName={t('a11y.itemAction', { action: t('action.edit'), item: names[index] ?? '' })}
              onPress={() => edit(c)}
            >
              {t('action.edit')}
            </Button>
            <Button
              variant="text"
              onPress={() => remove(c)}
              accessibleName={t('a11y.itemAction', { action: t('action.delete'), item: names[index] ?? '' })}
            >
              {t('action.delete')}
            </Button>
          </div>
        </article>
      ))}
      <DiscardConfirm
        open={leaving !== null}
        onKeep={() => setLeaving(null)}
        onDiscard={() => {
          const proceed = leaving;
          setLeaving(null);
          if (proceed)
            afterDialogClosed(() => {
              release();
              proceed();
            });
        }}
      />
      {open ? (
        <Composer
          focusKey={open.editing?.id ?? 'new'}
          label={t('comment.label')}
          hint={visibleTo}
          saveLabel={t('comment.save')}
          maxLength={TEXT_MAX_LENGTH}
          text={text}
          onText={setText}
          send={send}
          onSave={go}
          onCancel={send.status === 'idle' ? close : undefined}
          conflict={conflict ? { current: conflict.body, onDrop: close } : undefined}
        />
      ) : (
        <>
          <Button
            variant="secondary"
            locked={unknown}
            onPress={() => {
              reset();
              setConflict(null);
              setOpen({ editing: null });
            }}
          >
            {t('comment.add')}
          </Button>
          {unknown ? (
            <Retry onRetry={() => onRetryAudience?.()} error={audienceError ?? { kind: 'unknown' }} />
          ) : (
            <p className="coaching__hint">{visibleTo}</p>
          )}
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Trainer mode (SCR-044)

function TrainerNotes({
  data,
  accountId,
  sessionId,
  sessionRevision,
  onDenied,
  offline = false,
}: Common & { sessionRevision: number; onDenied(): void; offline?: boolean }): ReactElement {
  const toast = useToast();
  const read = useCallback(() => data.listSessionNotes({ sessionId }), [data, sessionId]);
  const [notes, reload] = useLoad(read);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<SessionNote | null>(null);
  const [conflict, setConflict] = useState<SessionNote | null>(null);
  const [denied, setDenied] = useState(false);
  const reviewed = useRef<number | null>(null);
  const focusId = useRef<string | null>(null);
  // Leaving the page with note text not published asks first (SCR-044 Actions; G-051).
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  useLeaveGuard(text.trim() !== '' && text !== (editing?.body ?? ''), (proceed) => setLeaving(() => proceed));

  const onText = (v: string) => {
    if (reviewed.current === null && v !== '') reviewed.current = sessionRevision; // D-326
    if (v === '') reviewed.current = null;
    setText(v);
  };
  const run = useCallback(
    (operationId: OperationId) => {
      const body = sendableText(text) ?? '';
      const opts = { operationId, accountId };
      return editing
        ? data.editSessionNote({ noteId: editing.id, baseRevision: editing.revision, body }, opts)
        : data.publishSessionNote({ sessionId, reviewedRevision: reviewed.current ?? sessionRevision, body }, opts);
    },
    [data, accountId, sessionId, sessionRevision, text, editing],
  );
  const done = useCallback(
    (note: SessionNote) => {
      if (!editing) toast.show({ text: t('note.published'), tone: 'ok' });
      focusId.current = note.id;
      setEditing(null);
      setConflict(null);
      setText('');
      reviewed.current = null;
      reload();
    },
    [editing, reload, toast],
  );
  const deniedNow = useCallback(() => {
    setDenied(true); // the text stays on screen, not stored (AC-F022-02)
    onDenied();
    reload();
  }, [onDenied, reload]);
  const stale = useCallback(
    (current: SessionNote) => {
      // Only an edit has a text to compare with; the typed one stays and the next save names the current revision.
      if (!editing) return;
      setEditing(current);
      setConflict(current);
      reload();
    },
    [editing, reload],
  );
  const [send, go, reset] = useSender(run, done, deniedNow, stale);
  const close = () => {
    // Cancel leaves with the edit: the note it was on takes focus.
    if (editing) focusId.current = editing.id;
    setEditing(null);
    setConflict(null);
    setText('');
  };

  /** Opens a note in the composer; typed text is dropped only on a yes. */
  const edit = (n: SessionNote) => {
    const apply = () => {
      reset();
      setConflict(null);
      setEditing(n);
      setText(n.body);
    };
    if (text.trim() !== '' && text !== (editing?.body ?? '')) setLeaving(() => apply);
    else apply();
  };

  const mine = notes.status === 'ready' && !offline ? notes.value.filter((n) => n.trainerId === accountId) : [];
  const names = uniqueNames(mine.map((n) => formatDateTime(n.firstPublishedAt)));
  useEffect(() => {
    if (!focusId.current) return;
    const el = document.querySelector<HTMLElement>(`[data-note="${focusId.current}"]`);
    if (el) {
      el.focus(); // after publish, focus moves to the new note (SCR-044 Accessibility)
      focusId.current = null;
    }
  });

  return (
    <section className="coaching__section" aria-labelledby="coaching-mine">
      <h2 id="coaching-mine">{t('note.mine')}</h2>
      {notes.status === 'loading' ? <LoadingState rows={1} /> : null}
      {notes.status === 'error' ? <Retry onRetry={reload} error={notes.error} /> : null}
      {mine.map((n, index) => (
        <NoteArticle
          key={n.id}
          note={n}
          withAuthor={false}
          action={
            <Button
              variant="text"
              locked={send.status !== 'idle'}
              accessibleName={t('a11y.itemAction', { action: t('note.editAction'), item: names[index] ?? '' })}
              onPress={() => edit(n)}
            >
              {t('note.editAction')}
            </Button>
          }
        />
      ))}
      {denied ? (
        <p className="field__error" role="alert">
          {t('note.deniedPublish')}
        </p>
      ) : null}
      <ConfirmDialog
        open={leaving !== null}
        title={t('note.discard.title')}
        confirmLabel={t('note.discardAction')}
        cancelLabel={t('note.keepEditing')}
        tone="danger"
        onConfirm={() => {
          const proceed = leaving;
          setLeaving(null);
          if (proceed) afterDialogClosed(proceed);
        }}
        onCancel={() => setLeaving(null)}
      />
      <Composer
        focusKey={editing?.id}
        label={t('note.label')}
        saveLabel={editing ? t('note.saveEdit') : t('note.publish')}
        text={text}
        onText={onText}
        send={send}
        onSave={go}
        onCancel={editing && send.status === 'idle' ? close : undefined}
        conflict={conflict ? { current: conflict.body, onDrop: close } : undefined}
      />
    </section>
  );
}

function TrainerComments({ data, sessionId, clientAuthor }: Common & { clientAuthor: string }): ReactElement {
  const read = useCallback(() => data.listSessionComments({ sessionId }), [data, sessionId]);
  const [comments, reload] = useLoad(read);
  const live = comments.status === 'ready' ? comments.value.filter((c) => c.deletedAt === null) : [];
  return (
    <section className="coaching__section" aria-labelledby="coaching-client-comments">
      <h2 id="coaching-client-comments">{t('note.clientComments')}</h2>
      {comments.status === 'loading' ? <LoadingState rows={1} /> : null}
      {comments.status === 'error' ? <Retry onRetry={reload} error={comments.error} /> : null}
      {comments.status === 'ready' && live.length === 0 ? <EmptyState text={t('note.noComments')} /> : null}
      {live.map((c) => (
        <article key={c.id} className="coaching__item">
          <header className="coaching__meta">
            <span>{t('note.meta', { author: clientAuthor, datetime: formatDateTime(c.createdAt) })}</span>
            {c.editedAt ? <StatusTag tone="neutral" text={t('note.edited')} /> : null}
          </header>
          <p className="coaching__body">{c.body}</p>
        </article>
      ))}
    </section>
  );
}

function Retry({ onRetry, error }: { onRetry(): void; error: { readonly kind: string } }): ReactElement {
  return <ReadError text={readFailureText(error)} onRetry={onRetry} />;
}
