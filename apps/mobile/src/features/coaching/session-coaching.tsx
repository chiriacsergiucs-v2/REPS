// The coaching slot of a workout session (CMP-180, F-022, F-069; native). Trainer mode (the client session screen) lists the
// trainer's own notes with a composer that publishes, and the client's comments with their author as "{label} ({email})".
// Client mode (mounted by the athlete's session screen, Task 708) lists the trainers' notes, records each note's display once
// (C-CH-04) and lets the client add, edit and delete comments with an Undo. The database decides every read and write
// (ADR-009); a denied publish is announced and the container clears the session (F-022 E1). One operation id per
// intended action, kept across retries (BR-019, AC-F022-05).
import {
  checkText,
  coachingData,
  failedSend,
  sendableText,
  TEXT_MAX_LENGTH,
  type CoachingError,
  type SessionComment,
  type SessionNote,
} from '@reps/domain-coaching';
import { commentAudienceText } from '@reps/app-core/coaching';
import { t, formatDateTime } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { AppText, Button, Card, IconButton, StatusBanner, TextButton, useFormFocus, useTheme } from '@reps/ui-native';
// TextButton is the ghost action (blue text) of a note or comment; Button the one primary action of a composer.
import { confirmDiscard } from '../confirm-discard.ts';
import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, Alert, AppState, View, type Text } from 'react-native';
import { newOperationId, type CommandError } from '../../platform/commands.ts';
import { LoadingLine, NoteField, Row, Section } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { blockedTextReason, commandText } from './text.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';

export type CoachingFeatures = { notes: boolean; comments: boolean };

type Common = { accountId: AccountId; sessionId: Uuid; features?: CoachingFeatures };

export type SessionCoachingProps =
  | (Common & {
      mode: 'client';
      /** The account has an accepted connection as a client (the notes heading shows only then, RV3-032). */
      hasConnection: boolean;
      /** Names of the trainers the client shares workouts with now (commentAudience); empty = only the client; null = unknown
       * (the connections could not be read): nothing is claimed and no comment is composed until the retry answers. */
      audience: string[] | null;
      audienceError?: { kind: string } | undefined;
      onRetryAudience?: () => void;
    })
  | (Common & {
      mode: 'trainer';
      /** The session revision on screen when typing started (D-326). */
      sessionRevision: number;
      /** "{label} ({email})" of the client, the author line of the client's comments (UI-D27). */
      clientAuthor: string;
      /** A publish was denied: the container clears the client's session (F-022 E1). */
      onDenied(): void;
    });

const ALL: CoachingFeatures = { notes: true, comments: true };

export function SessionCoaching(props: SessionCoachingProps) {
  const features = props.features ?? ALL;
  if (!features.notes && !features.comments) return null;
  return (
    <>
      {features.notes ? props.mode === 'client' ? <ClientNotes {...props} /> : <TrainerNotes {...props} /> : null}
      {features.comments ? (
        props.mode === 'client' ? (
          <ClientComments {...props} />
        ) : (
          <TrainerComments {...props} />
        )
      ) : null}
    </>
  );
}

// One intended send: the operation id is kept across retries and the answer state shown.
type Send = { opId: OperationId; status: 'idle' | 'sending' | 'unconfirmed'; message: string | null };
const freshSend = (): Send => ({ opId: newOperationId(), status: 'idle', message: null });

function useSender<T>(
  run: (opId: OperationId) => Promise<Result<T, CommandError<CoachingError>>>,
  onDone: (value: T) => void,
  onDenied?: () => void,
  onStale?: () => void,
): [Send, () => void, () => void] {
  const [send, setSend] = useState<Send>(freshSend);
  const inFlight = useRef(false);
  const go = useCallback(() => {
    if (inFlight.current) return; // a second press while sending is not a second intended action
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
      } else {
        const stale = answer.error.kind === 'stale_revision';
        const message = stale ? t('conflict.title') : commandText(answer.error);
        setSend((s) => ({ ...s, opId: newOperationId(), status: 'idle', message }));
        if (stale) onStale?.();
      }
    });
  }, [run, onDone, onDenied, onStale, send.opId, send.status]);
  const reset = useCallback(() => setSend(freshSend()), []);
  return [send, go, reset];
}

function Composer({
  labelRef,
  ...props
}: {
  label: string;
  hint?: string;
  saveLabel: string;
  text: string;
  onText(v: string): void;
  send: Send;
  onSave(): void;
  onCancel?: (() => void) | undefined;
  maxLength?: number;
  /** Shown in place of sending: the save action is disabled while it is present. */
  blocker?: ReactNode;
  labelRef?: Ref<ComponentRef<typeof Text>>;
}) {
  const { label, hint, saveLabel, text, onText, send, onSave, onCancel, maxLength, blocker } = props;
  const blocked = blockedTextReason(text, maxLength);
  const theme = useTheme();
  return (
    <Card>
      <NoteField
        labelRef={labelRef}
        label={label}
        {...(hint ? { hint } : {})}
        value={text}
        onChangeText={onText}
        editable={send.status === 'idle'}
        errorText={blocked && text !== '' ? blocked : undefined}
      />
      {send.status === 'unconfirmed' ? <StatusBanner message={t('state.unconfirmed')} /> : null}
      {send.message ? <StatusBanner tone="error" message={send.message} /> : null}
      {blocker}
      {/* The one primary action runs the full width of the card; cancel is a ghost link under it. */}
      <View style={{ gap: theme.spacing.space2, alignSelf: 'stretch' }}>
        <Button
          label={send.status === 'unconfirmed' ? t('action.retry') : saveLabel}
          onPress={onSave}
          disabled={blocked !== undefined || send.status === 'sending' || Boolean(blocker)}
        />
        {onCancel ? <TextButton label={t('action.cancel')} onPress={onCancel} /> : null}
      </View>
    </Card>
  );
}

function NoteCard({
  note,
  withAuthor,
  onShown,
  action,
  actionRef,
}: {
  note: SessionNote;
  withAuthor: boolean;
  onShown?: (id: Uuid) => void;
  action?: { label: string; onPress: () => void; disabled?: boolean };
  actionRef?: Ref<ComponentRef<typeof View>>;
}) {
  const theme = useTheme();
  useEffect(() => {
    onShown?.(note.id);
  }, [note.id, onShown]);
  const time = formatDateTime(note.firstPublishedAt); // the first publication time, also after an edit
  return (
    <Card>
      <AppText variant="caption" color="muted">
        {withAuthor ? t('note.meta', { author: note.authorName ?? note.authorEmail, datetime: time }) : time}
      </AppText>
      {note.editedAt ? (
        <AppText variant="caption" color="muted">
          {t('note.edited')}
        </AppText>
      ) : null}
      {/* A standing fact about the note, not a new error: marked by the accent rule and not announced. */}
      {note.workoutChangedAfterNote ? (
        <View style={{ borderLeftWidth: 2, borderLeftColor: theme.colors.accent, paddingLeft: theme.spacing.space2 }}>
          <AppText variant="caption">{t('note.changedAfter')}</AppText>
        </View>
      ) : null}
      <AppText>{note.body}</AppText>
      {action ? (
        <TextButton
          {...(actionRef ? { ref: actionRef } : {})}
          label={action.label}
          accessibilityLabel={t('a11y.itemAction', { action: action.label, item: time })}
          disabled={action.disabled ?? false}
          onPress={action.onPress}
        />
      ) : null}
    </Card>
  );
}

/**
 * After a `stale_revision` answer: reads the list again and, when the edited item arrives with another revision, rebases
 * the editor on it. The typed text stays, so the next save is the person's choice against what the list now shows (BR-020).
 */
function useRebase<T extends { id: Uuid; revision: number }>(
  items: readonly T[],
  editing: T | null,
  reload: () => void,
  rebase: (fresh: T) => void,
): () => void {
  const [staleId, setStaleId] = useState<Uuid | null>(null);
  if (staleId !== null) {
    if (editing?.id !== staleId) setStaleId(null);
    else {
      const fresh = items.find((item) => item.id === staleId);
      if (fresh && fresh.revision !== editing.revision) {
        setStaleId(null);
        rebase(fresh);
      }
    }
  }
  return useCallback(() => {
    setStaleId(editing?.id ?? null);
    reload();
  }, [editing, reload]);
}

// ---------------------------------------------------------------------------------------------------------------------
// Client mode

function ClientNotes({ sessionId, hasConnection }: Extract<SessionCoachingProps, { mode: 'client' }>) {
  const read = useCallback(() => coachingData.listSessionNotes({ sessionId }), [sessionId]);
  const [notes, reload] = useLoad(read);
  // `shown` holds a note only once the server answered (C-CH-04); a failed or offline call is retried the next time the
  // note is displayed. `sending` stops two calls for one note at the same time.
  const shown = useRef(new Set<string>());
  const sending = useRef(new Set<string>());
  const record = useCallback((noteId: Uuid) => {
    if (shown.current.has(noteId) || sending.current.has(noteId) || AppState.currentState !== 'active') return;
    sending.current.add(noteId);
    void coachingData
      .recordNoteDisplayed({ noteId })
      .then((result) => {
        // A refusal is definitive (the note is not readable): do not ask again.
        if (result.ok || result.error.kind === 'denied') shown.current.add(noteId);
      })
      .finally(() => sending.current.delete(noteId));
  }, []);
  if (notes.status === 'ready' && notes.value.length === 0 && !hasConnection) return null; // RV3-032
  return (
    <Section title={t('session.notes')}>
      {notes.status === 'loading' ? <LoadingLine quiet /> : null}
      {notes.status === 'error' ? <RetryBlock onRetry={reload} error={notes.error} /> : null}
      {notes.status === 'ready' && notes.value.length === 0 ? <AppText>{t('session.noNotes')}</AppText> : null}
      {notes.status === 'ready'
        ? notes.value.map((n) => <NoteCard key={n.id} note={n} withAuthor onShown={record} />)
        : null}
    </Section>
  );
}

function ClientComments({
  accountId,
  sessionId,
  audience,
  audienceError,
  onRetryAudience,
}: Extract<SessionCoachingProps, { mode: 'client' }>) {
  const read = useCallback(() => coachingData.listSessionComments({ sessionId }), [sessionId]);
  const [comments, reload] = useLoad(read);
  const [open, setOpen] = useState<{ editing: SessionComment | null } | null>(null);
  const [text, setText] = useState('');
  const [undo, setUndo] = useState<SessionComment | null>(null);
  const unknown = audience === null;
  const visibleTo = commentAudienceText(audience);

  const run = useCallback(
    (operationId: OperationId) => {
      // The bound refuses, never clamps (ADR-012): the save action stays disabled over it and the server refuses the same.
      const check = checkText(text, TEXT_MAX_LENGTH);
      const body = check.kind === 'ok' ? check.text : '';
      const opts = { operationId, accountId };
      return open?.editing
        ? coachingData.editSessionComment(
            { commentId: open.editing.id, baseRevision: open.editing.revision, body },
            opts,
          )
        : coachingData.addSessionComment({ sessionId, body }, opts);
    },
    [accountId, sessionId, text, open],
  );
  const done = useCallback(() => {
    setOpen(null);
    setText('');
    reload();
  }, [reload]);
  const stale = useRebase(comments.status === 'ready' ? comments.value : [], open?.editing ?? null, reload, (fresh) =>
    setOpen({ editing: fresh }),
  );
  const [send, go, reset] = useSender(run, done, undefined, stale);
  const { headingRef, openerRef } = useFormFocus(open ? (open.editing?.id ?? 'new') : null);

  // Delete and Undo: one operation id per pending action (a comment and the direction), kept across retries and dropped
  // after a definitive answer (BR-019); a second press while one is in flight is ignored; a failure shows its typed message.
  const ops = useRef(new Map<string, OperationId>());
  const busy = useRef(false);
  const [failure, setFailure] = useState<string | null>(null);
  const setDeleted = async (c: SessionComment, deleted: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setFailure(null);
    const key = `${c.id}:${deleted ? 'delete' : 'undo'}`;
    const operationId = ops.current.get(key) ?? newOperationId();
    ops.current.set(key, operationId);
    let answer;
    try {
      answer = await coachingData.setSessionCommentDeleted(
        { commentId: c.id, baseRevision: c.revision, deleted },
        { operationId, accountId },
      );
    } finally {
      busy.current = false;
    }
    if (answer.ok) {
      ops.current.delete(key);
      setUndo(deleted ? answer.value : null);
      if (deleted) AccessibilityInfo.announceForAccessibility(t('comment.deleted'));
    } else {
      const kind = answer.error.kind;
      if (kind !== 'unconfirmed' && kind !== 'offline') ops.current.delete(key);
      setFailure(kind === 'unconfirmed' ? t('state.unconfirmed') : commandText(answer.error));
    }
    reload();
  };
  // Cancel, or editing another comment, replaces the composer's text: ask when it holds unsent words.
  const unsent = open !== null && text.trim() !== '' && text !== (open.editing?.body ?? '');
  const orAsk = (leave: () => void) => (unsent ? confirmDiscard(leave) : leave());
  useConfirmLeave(unsent);
  const remove = (c: SessionComment) => void setDeleted(c, true);
  const undoDelete = (c: SessionComment) => void setDeleted(c, false);

  const live = comments.status === 'ready' ? comments.value.filter((c) => c.deletedAt === null) : [];
  return (
    <Section title={t('session.comments')}>
      {comments.status === 'loading' ? <LoadingLine quiet /> : null}
      {comments.status === 'error' ? <RetryBlock onRetry={reload} error={comments.error} /> : null}
      {live.map((c) => (
        <Card key={c.id}>
          <AppText variant="caption" color="muted">
            {formatDateTime(c.createdAt)}
          </AppText>
          {c.editedAt ? (
            <AppText variant="caption" color="muted">
              {t('note.edited')}
            </AppText>
          ) : null}
          <AppText>{c.body}</AppText>
          <Row>
            <TextButton
              ref={openerRef(c.id)}
              label={t('action.edit')}
              accessibilityLabel={t('a11y.itemAction', { action: t('action.edit'), item: formatDateTime(c.createdAt) })}
              // A held send keeps its operation id until it is answered: opening another comment would drop it.
              disabled={unknown || send.status !== 'idle'}
              onPress={() =>
                orAsk(() => {
                  reset();
                  setText(c.body);
                  setOpen({ editing: c });
                  AccessibilityInfo.announceForAccessibility(t('comment.label'));
                })
              }
            />
            <IconButton
              icon="trash"
              label={t('a11y.itemAction', {
                action: t('action.delete'),
                item: formatDateTime(c.createdAt),
              })}
              variant="danger"
              onPress={() => remove(c)}
            />
          </Row>
        </Card>
      ))}
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {undo ? (
        <Card>
          <AppText>{t('comment.deleted')}</AppText>
          <TextButton label={t('action.undoDelete')} onPress={() => undoDelete(undo)} />
        </Card>
      ) : null}
      {open ? (
        <Composer
          labelRef={headingRef}
          label={t('comment.label')}
          hint={visibleTo}
          blocker={
            unknown ? (
              <RetryBlock onRetry={() => onRetryAudience?.()} error={audienceError ?? { kind: 'unknown' }} />
            ) : null
          }
          saveLabel={t('comment.save')}
          maxLength={TEXT_MAX_LENGTH}
          text={text}
          onText={setText}
          send={send}
          onSave={go}
          onCancel={
            send.status === 'idle'
              ? () =>
                  orAsk(() => {
                    setOpen(null);
                    setText('');
                  })
              : undefined
          }
        />
      ) : (
        <>
          <Button
            ref={openerRef('new')}
            label={t('comment.add')}
            variant="secondary"
            disabled={unknown}
            onPress={() => {
              reset();
              setUndo(null);
              setFailure(null);
              setOpen({ editing: null });
              AccessibilityInfo.announceForAccessibility(t('comment.label'));
            }}
          />
          {unknown ? (
            <RetryBlock onRetry={() => onRetryAudience?.()} error={audienceError ?? { kind: 'unknown' }} />
          ) : (
            <AppText variant="caption" color="muted">
              {visibleTo}
            </AppText>
          )}
        </>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------------------------------------------------
// Trainer mode

function TrainerNotes({
  accountId,
  sessionId,
  sessionRevision,
  onDenied,
}: Extract<SessionCoachingProps, { mode: 'trainer' }>) {
  const read = useCallback(() => coachingData.listSessionNotes({ sessionId }), [sessionId]);
  const [notes, reload] = useLoad(read);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<SessionNote | null>(null);
  const [denied, setDenied] = useState(false);
  const [published, setPublished] = useState(false);
  const reviewed = useRef<number | null>(null);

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
        ? coachingData.editSessionNote({ noteId: editing.id, baseRevision: editing.revision, body }, opts)
        : coachingData.publishSessionNote(
            { sessionId, reviewedRevision: reviewed.current ?? sessionRevision, body },
            opts,
          );
    },
    [accountId, sessionId, sessionRevision, text, editing],
  );
  const done = useCallback(() => {
    setPublished(!editing);
    setEditing(null);
    setText('');
    reviewed.current = null;
    reload();
  }, [editing, reload]);
  const deniedNow = useCallback(() => {
    setDenied(true); // the text stays on screen, not stored (AC-F022-02)
    onDenied();
    reload();
  }, [onDenied, reload]);
  const stale = useRebase(notes.status === 'ready' ? notes.value : [], editing, reload, setEditing);
  const [send, go, reset] = useSender(run, done, deniedNow, stale);
  const { headingRef, openerRef } = useFormFocus(editing?.id ?? null);

  const startEdit = (n: SessionNote) => {
    reset();
    setPublished(false);
    setEditing(n);
    setText(n.body);
    reviewed.current = null;
    AccessibilityInfo.announceForAccessibility(t('note.label'));
  };
  // Editing another note replaces the composer's text: ask when it holds unsent words.
  const edit = (n: SessionNote) => {
    if (text.trim() === '' || text === editing?.body) return startEdit(n);
    Alert.alert(t('form.discardText'), undefined, [
      { text: t('note.keepEditing'), style: 'cancel' },
      { text: t('note.discardAction'), style: 'destructive', onPress: () => startEdit(n) },
    ]);
  };

  useConfirmLeave(text.trim() !== '' && text !== (editing?.body ?? ''));

  const mine = notes.status === 'ready' ? notes.value.filter((n) => n.trainerId === accountId) : [];
  return (
    <Section title={t('note.mine')}>
      {notes.status === 'loading' ? <LoadingLine quiet /> : null}
      {notes.status === 'error' ? <RetryBlock onRetry={reload} error={notes.error} /> : null}
      {mine.map((n) => (
        <NoteCard
          key={n.id}
          note={n}
          withAuthor={false}
          actionRef={openerRef(n.id)}
          // A held send keeps its operation id until it is answered: editing another note would drop it.
          action={{ label: t('note.editAction'), onPress: () => edit(n), disabled: send.status !== 'idle' }}
        />
      ))}
      {denied ? <StatusBanner tone="error" message={t('note.deniedPublish')} /> : null}
      {published ? <StatusBanner message={t('note.published')} /> : null}
      <Composer
        labelRef={headingRef}
        label={t('note.label')}
        saveLabel={editing ? t('note.saveEdit') : t('note.publish')}
        text={text}
        onText={onText}
        send={send}
        onSave={go}
        onCancel={
          editing && send.status === 'idle'
            ? () => {
                const leave = () => {
                  setEditing(null);
                  setText('');
                  reviewed.current = null; // D-326: the next note reviews the session anew
                };
                if (text.trim() === '' || text === editing.body) leave();
                else confirmDiscard(leave);
              }
            : undefined
        }
      />
    </Section>
  );
}

function TrainerComments({ sessionId, clientAuthor }: Extract<SessionCoachingProps, { mode: 'trainer' }>) {
  const read = useCallback(() => coachingData.listSessionComments({ sessionId }), [sessionId]);
  const [comments, reload] = useLoad(read);
  const live = comments.status === 'ready' ? comments.value.filter((c) => c.deletedAt === null) : [];
  return (
    <Section title={t('note.clientComments')}>
      {comments.status === 'loading' ? <LoadingLine quiet /> : null}
      {comments.status === 'error' ? <RetryBlock onRetry={reload} error={comments.error} /> : null}
      {comments.status === 'ready' && live.length === 0 ? <AppText>{t('note.noComments')}</AppText> : null}
      {live.map((c) => (
        <Card key={c.id}>
          <AppText variant="caption" color="muted">
            {t('note.meta', { author: clientAuthor, datetime: formatDateTime(c.createdAt) })}
          </AppText>
          {c.editedAt ? (
            <AppText variant="caption" color="muted">
              {t('note.edited')}
            </AppText>
          ) : null}
          <AppText>{c.body}</AppText>
        </Card>
      ))}
    </Section>
  );
}
