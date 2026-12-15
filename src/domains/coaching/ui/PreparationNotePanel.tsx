// CMP-185 PreparationNoteCard and SCR-043 Preparation note dialog (F-068, BR-031): the one trainer-only cue of a pair,
// an `aside` labelled "Notă de pregătire" that the container places first after the h1 header block (RV3-023). "Doar tu
// vezi asta." is visible text. Delete asks first, then hides the cue with "Anulează ștergerea" until the page is left,
// which shows the same text again (D-348, AC-F068-05). A second pin is impossible: a stale save opens the current cue
// for editing (F-068 E2). The database decides who reads and writes the cue (ADR-009); no publication event (AC-F068-04).
import { useCallback, useState, type ReactElement } from 'react';
import { newOperationId } from '../../../platform/commands/index.ts';
import { t } from '../../../platform/i18n/index.ts';
import type { AccountId, OperationId, Uuid } from '../../../shared/ids.ts';
import {
  afterDialogClosed,
  Button,
  ConfirmDialog,
  ConflictPanel,
  Dialog,
  ErrorState,
  LoadingState,
  SaveStatus,
  TextField,
  useToast,
} from '../../../ui-kit/index.ts';
import type { CoachingData } from '../data/index.ts';
import { checkText, TEXT_MAX_LENGTH, type PreparationNote } from '../model/index.ts';
import { blockedTextReason, commandText, useLoad } from './shared.ts';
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
  /** The cue as another device saved it meanwhile (stale revision, F-068 E2): shown beside this text (CMP-024). */
  conflict: PreparationNote | null;
};

export function PreparationNotePanel({ data, accountId, relationshipId }: PreparationNotePanelProps): ReactElement {
  const toast = useToast();
  const read = useCallback(() => data.getPreparationNote({ relationshipId }), [data, relationshipId]);
  const [loaded, reload] = useLoad(read);
  // The cue as last answered by a command (it wins over the read until the next refetch).
  const [answer, setAnswer] = useState<PreparationNote | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [discard, setDiscard] = useState(false);

  const fromRead = loaded.status === 'ready' ? loaded.value : null;
  const note = answer && (!fromRead || answer.revision >= fromRead.revision) ? answer : fromRead;
  const pinned = note && !note.hidden ? note : null;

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
    const current = editor;
    setEditor({ ...current, status: 'sending', message: null, conflict: null });
    void data
      .savePreparationNote(
        { relationshipId, baseRevision: current.base, body },
        { operationId: current.opId, accountId },
      )
      .then((result) => {
        if (result.ok) {
          setAnswer(result.value);
          setEditor(null);
          reload();
          return;
        }
        const e = result.error;
        if (e.kind === 'unconfirmed') {
          setEditor({ ...current, status: 'unconfirmed' });
        } else if (e.kind === 'stale_revision') {
          // F-068 E2: no second cue; the existing one and this text are shown side by side (CMP-024).
          const cur = e.current as PreparationNote;
          setAnswer(cur);
          setEditor({
            ...current,
            base: cur.revision,
            opId: newOperationId(),
            status: 'idle',
            message: null,
            conflict: cur,
          });
        } else {
          setEditor({ ...current, opId: newOperationId(), status: 'idle', message: commandText(e) });
        }
      });
  };

  const setHidden = (target: PreparationNote, hidden: boolean) =>
    data.setPreparationNoteHidden(
      { relationshipId, baseRevision: target.revision, hidden },
      { operationId: newOperationId(), accountId },
    );

  const remove = () => {
    setConfirm(false);
    if (!pinned) return;
    void setHidden(pinned, true).then((result) => {
      if (!result.ok) {
        reload();
        return;
      }
      const hiddenNote = result.value;
      setAnswer(hiddenNote);
      toast.show({
        text: t('prep.deleted'),
        tone: 'info',
        action: {
          label: t('action.undoDelete'),
          onPress: () =>
            void setHidden(hiddenNote, false).then((back) => {
              if (back.ok) setAnswer(back.value);
              else reload();
            }),
        },
      });
    });
  };

  const blocked = editor ? blockedTextReason(editor.text, TEXT_MAX_LENGTH) : undefined;

  return (
    <aside className="coaching__prep card" aria-labelledby="prep-heading">
      <h2 id="prep-heading">{t('prep.heading')}</h2>
      {loaded.status === 'loading' && !answer ? <LoadingState rows={1} /> : null}
      {loaded.status === 'error' && !answer ? <ErrorState onRetry={reload} /> : null}
      {pinned ? (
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
      ) : loaded.status === 'ready' || answer ? (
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
          dirty={dirty}
          onDiscardRequest={() => setDiscard(true)}
          footer={
            <>
              {editor.conflict ? null : (
                <Button
                  variant="primary"
                  onPress={save}
                  busy={editor.status === 'sending'}
                  {...(blocked !== undefined ? { blockedReason: blocked } : {})}
                >
                  {t('action.save')}
                </Button>
              )}
              <Button variant="text" onPress={close}>
                {t('action.cancel')}
              </Button>
            </>
          }
        >
          {editor.conflict ? (
            <ConflictPanel
              current={<p className="coaching__body">{editor.conflict.body}</p>}
              mine={<p className="coaching__body">{editor.text}</p>}
              onReapply={() => setEditor({ ...editor, conflict: null })}
              onDrop={() =>
                setEditor({
                  ...editor,
                  text: editor.conflict?.body ?? '',
                  conflict: null,
                })
              }
            />
          ) : (
            <>
              <TextField
                label={t('prep.text')}
                value={editor.text}
                onChange={(text) => setEditor({ ...editor, text })}
                multiline
                autoFocus
                readOnly={editor.status !== 'idle'}
              />
              <p className="coaching__hint">{t('reminder.private')}</p>
            </>
          )}
          {editor.status === 'sending' ? <SaveStatus state={{ kind: 'saving' }} /> : null}
          {editor.status === 'unconfirmed' ? <SaveStatus state={{ kind: 'unconfirmed', retry: save }} /> : null}
          {editor.message ? <ErrorState text={editor.message} /> : null}
        </Dialog>
      ) : null}
    </aside>
  );
}
