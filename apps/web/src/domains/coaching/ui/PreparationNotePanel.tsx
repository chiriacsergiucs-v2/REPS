// CMP-185 PreparationNoteCard and SCR-043 Preparation note dialog (F-068, BR-031): the one trainer-only cue of a pair,
// an `aside` labelled "Notă de pregătire" that the container places first after the h1 header block (RV3-023). "Doar tu
// vezi asta." is visible text. Delete asks first, then hides the cue with "Anulează ștergerea" until the page is left,
// which shows the same text again (D-348, AC-F068-05). A second pin is impossible: a stale save keeps the typed text,
// shows the current cue beside it and lets the trainer save over it or drop theirs (F-068 E2, BR-020). The database decides who reads and writes the cue (ADR-009); no publication event (AC-F068-04).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { newOperationId, pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import {
  afterDialogClosed,
  Button,
  ConfirmDialog,
  ConflictPanel,
  Dialog,
  LoadingState,
  readFailureText,
  TextField,
  useToast,
  useLoad,
  useFocusWhenLost,
  ReadError,
} from '../../../ui-kit/index.ts';
import type { CoachingData } from '@reps/domain-coaching/data';
import { checkText, TEXT_MAX_LENGTH, type PreparationNote } from '@reps/domain-coaching/model';
import { blockedTextReason, commandText } from './shared.ts';
import './coaching.css';

export interface PreparationNotePanelProps {
  data: CoachingData;
  accountId: AccountId;
  relationshipId: Uuid;
}

type Editor = {
  text: string;
  base: number;
  opId: OperationId;
  status: 'idle' | 'sending' | 'unconfirmed';
  message: string | null;
  /** The server's cue after a stale save, until the trainer chooses. */
  conflict: PreparationNote | null;
};

/** A delete or an undo the server did not take; `retry` resends it with the same operation id. */
type Failure = { text: string; retry?: () => void };

export function PreparationNotePanel({ data, accountId, relationshipId }: PreparationNotePanelProps): ReactElement {
  const toast = useToast();
  const read = useCallback(() => data.getPreparationNote({ relationshipId }), [data, relationshipId]);
  const [loaded, reload] = useLoad(read);
  // The cue as last answered by a command (it wins over the read until the next refetch).
  const [answer, setAnswer] = useState<PreparationNote | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [discard, setDiscard] = useState(false);
  // A delete or an undo the server did not take says why (commandText), instead of only reading again.
  const [failure, setFailure] = useState<Failure | null>(null);
  const hiding = useRef(false);

  const fromRead = loaded.status === 'ready' ? loaded.value : null;
  const note = answer && (!fromRead || answer.revision >= fromRead.revision) ? answer : fromRead;
  const pinned = note && !note.hidden ? note : null;
  // Pin and delete remove the button that held focus: the heading takes it.
  const heading = useRef<HTMLHeadingElement>(null);
  useFocusWhenLost(loaded.status === 'loading' && !answer ? null : pinned !== null, () => heading.current);
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);

  // Text written and not saved: closing asks first (SCR-043 Accessibility; G-051).
  const dirty = editor !== null && editor.text.trim() !== '' && editor.text !== (pinned?.body ?? '');
  const close = () => (dirty ? setDiscard(true) : setEditor(null));

  const open = () =>
    setEditor({
      text: pinned?.body ?? '',
      base: note?.revision ?? 0, // a hidden cue is replaced from its own revision
      opId: newOperationId(),
      status: 'idle',
      message: null,
      conflict: null,
    });

  const save = () => {
    if (!editor || editor.status === 'sending') return;
    // The cue holds at most TEXT_MAX_LENGTH characters (OPEN-401, Task 124); the server refuses the same.
    const check = checkText(editor.text, TEXT_MAX_LENGTH);
    if (check.kind !== 'ok') return;
    const body = check.text;
    const current: Editor = { ...editor, conflict: null };
    setEditor({ ...current, status: 'sending', message: null });
    // An answer that arrives after the dialog closed, or after another one opened, leaves the editor as it is.
    const settle = (next: Editor | null) => setEditor((e) => (e?.opId === current.opId ? next : e));
    void data
      .savePreparationNote(
        { relationshipId, baseRevision: current.base, body },
        { operationId: current.opId, accountId },
      )
      .then((result) => {
        if (result.ok) {
          setAnswer(result.value);
          settle(null);
          reload();
          return;
        }
        const e = result.error;
        if (e.kind === 'unconfirmed') {
          settle({ ...current, status: 'unconfirmed' });
        } else if (e.kind === 'stale_revision') {
          // F-068 E2: no second cue. The typed text stays; saving over the current one is a new payload, so a new id.
          const cur = e.current as PreparationNote | null;
          setAnswer(cur);
          reload();
          const next = { ...current, opId: newOperationId(), status: 'idle' as const };
          // No current cue (it went meanwhile): the next save starts from nothing.
          settle(
            cur ? { ...next, base: cur.revision, conflict: cur } : { ...next, base: 0, message: commandText(e) },
          );
        } else {
          settle({ ...current, opId: newOperationId(), status: 'idle', message: commandText(e) });
        }
      });
  };

  // Delete and undo: one operation id per intended action, kept while the answer is unknown (BR-019, ADR-010); a second
  // press while one is in flight is ignored.
  const setHidden = (target: PreparationNote, hidden: boolean): void => {
    if (hiding.current) return;
    hiding.current = true;
    setFailure(null);
    const input = { relationshipId, baseRevision: target.revision, hidden };
    const key = pendingKey(accountId, 'coaching_set_prep_note_hidden', relationshipId, String(target.revision));
    void runWithPending(key, input, (operationId) =>
      data.setPreparationNoteHidden(input, { operationId, accountId }),
    ).then((result) => {
      hiding.current = false;
      if (!result.ok) {
        const kind = result.error.kind;
        setFailure(
          kind === 'unconfirmed' || kind === 'offline'
            ? {
                text: kind === 'unconfirmed' ? t('state.unconfirmed') : commandText(result.error),
                retry: () => setHidden(target, hidden),
              }
            : { text: commandText(result.error) },
        );
        reload();
        return;
      }
      setAnswer(result.value);
      if (!hidden) return;
      const hiddenNote = result.value;
      toast.show({
        text: t('prep.deleted'),
        tone: 'info',
        action: { label: t('action.undoDelete'), onPress: () => setHidden(hiddenNote, false) },
      });
    });
  };

  const remove = () => {
    setConfirm(false);
    if (pinned) setHidden(pinned, true);
  };

  const blocked = editor ? blockedTextReason(editor.text, TEXT_MAX_LENGTH) : undefined;

  return (
    <aside className="coaching__prep" aria-labelledby="prep-heading">
      <h2 ref={heading} id="prep-heading" tabIndex={-1}>
        {t('prep.heading')}
      </h2>
      {loaded.status === 'loading' && !answer ? <LoadingState rows={1} /> : null}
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
      {loaded.status === 'error' && !answer ? (
        // A cue that could not be read is not an empty cue: no pin action (it would save over revision 0), only retry.
        <ReadError text={readFailureText(loaded.error)} onRetry={reload} />
      ) : pinned ? (
        <>
          <p className="coaching__body">{pinned.body}</p>
          <p className="coaching__hint">{t('reminder.private')}</p>
          <div className="coaching__actions">
            <Button variant="secondary" onPress={open}>
              {t('action.edit')}
            </Button>
            <Button variant="text" onPress={() => setConfirm(true)}>
              {t('prep.delete')}
            </Button>
          </div>
        </>
      ) : loaded.status !== 'loading' || answer ? (
        <Button variant="secondary" onPress={open}>
          {t('prep.pin')}
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirm}
        title={t('prep.deleteConfirm')}
        confirmLabel={t('prep.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={remove}
        onCancel={() => setConfirm(false)}
      />
      <ConfirmDialog
        open={discard}
        title={t('form.discardText')}
        confirmLabel={t('note.discardAction')}
        cancelLabel={t('note.keepEditing')}
        tone="danger"
        onConfirm={() => {
          setDiscard(false);
          afterDialogClosed(() => setEditor(null));
        }}
        onCancel={() => setDiscard(false)}
      />
      {editor ? (
        <Dialog
          title={t('prep.heading')}
          open
          onClose={() => setEditor(null)}
          initialFocus={field}
          dirty={dirty}
          onDiscardRequest={() => setDiscard(true)}
          footer={
            editor.conflict ? undefined : (
              <>
                <Button
                  variant="primary"
                  onPress={save}
                  busy={editor.status === 'sending'}
                  {...(blocked !== undefined ? { blockedReason: blocked } : {})}
                >
                  {t('action.save')}
                </Button>
                <Button variant="text" onPress={close}>
                  {t('action.cancel')}
                </Button>
              </>
            )
          }
        >
          <TextField
            label={t('prep.text')}
            value={editor.text}
            onChange={(text) => setEditor({ ...editor, text })}
            multiline
            inputRef={field}
            readOnly={editor.status !== 'idle'}
          />
          {editor.conflict ? (
            <ConflictPanel
              current={<p>{editor.conflict.hidden ? t('prep.deleted') : editor.conflict.body}</p>}
              mine={<p>{editor.text}</p>}
              onReapply={save}
              onDrop={() => setEditor(null)}
            />
          ) : null}
          <p className="coaching__hint">{t('reminder.private')}</p>
          {editor.status === 'unconfirmed' ? (
            <p className="coaching__status" role="status">
              <span>{t('state.unconfirmed')}</span>{' '}
              <Button variant="text" onPress={save}>
                {t('action.retry')}
              </Button>
            </p>
          ) : null}
          {editor.message ? (
            <p className="field__error" role="alert">
              {editor.message}
            </p>
          ) : null}
        </Dialog>
      ) : null}
    </aside>
  );
}
