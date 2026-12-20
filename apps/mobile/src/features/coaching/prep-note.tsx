// The pinned preparation note of a pair (F-068, BR-031; native counterpart of CMP-185 and SCR-043): the one trainer-only cue,
// "Doar tu vezi asta." One operation id per intended save, kept across retries (BR-019). Delete asks first and can be undone
// until the page is left (D-348). A stale save opens the current cue for editing instead of a second one (F-068 E2). The
// database decides who reads and writes the cue (ADR-009).
import { checkText, coachingData, TEXT_MAX_LENGTH, type PreparationNote } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { AppText, Button, StatusBanner } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { newOperationId } from '../../platform/features.ts';
import { Card, LoadingLine, NoteField, Row, Section } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { blockedTextReason, commandText } from './text.ts';

type Editor = {
  text: string;
  base: number;
  opId: OperationId;
  status: 'idle' | 'sending' | 'unconfirmed';
  message: string | null;
};

export function PreparationNote({ accountId, relationshipId }: { accountId: AccountId; relationshipId: Uuid }) {
  const read = useCallback(() => coachingData.getPreparationNote({ relationshipId }), [relationshipId]);
  const [loaded, reload] = useLoad(read);
  // The cue as last answered by a command wins over the read until the next refetch.
  const [answer, setAnswer] = useState<PreparationNote | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);

  const fromRead = loaded.status === 'ready' ? loaded.value : null;
  const note = answer && (!fromRead || answer.revision >= fromRead.revision) ? answer : fromRead;
  const pinned = note && !note.hidden ? note : null;

  const open = () =>
    setEditor({
      text: pinned?.body ?? '',
      base: note?.revision ?? 0, // a hidden cue is replaced from its own revision
      opId: newOperationId(),
      status: 'idle',
      message: null,
    });

  const save = () => {
    if (!editor || editor.status === 'sending') return;
    const check = checkText(editor.text, TEXT_MAX_LENGTH);
    if (check.kind !== 'ok') return;
    const current = editor;
    setEditor({ ...current, status: 'sending', message: null });
    void coachingData
      .savePreparationNote(
        { relationshipId, baseRevision: current.base, body: check.text },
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
          const cur = e.current as PreparationNote;
          setAnswer(cur);
          setEditor({ text: cur.body, base: cur.revision, opId: newOperationId(), status: 'idle', message: null });
        } else {
          setEditor({ ...current, opId: newOperationId(), status: 'idle', message: commandText(e) });
        }
      });
  };

  const setHidden = (target: PreparationNote, hidden: boolean) =>
    coachingData.setPreparationNoteHidden(
      { relationshipId, baseRevision: target.revision, hidden },
      { operationId: newOperationId(), accountId },
    );

  const remove = () => {
    if (!pinned) return;
    void setHidden(pinned, true).then((result) => {
      if (result.ok) setAnswer(result.value);
      else reload();
    });
  };
  const confirmRemove = () =>
    Alert.alert(t('prep.deleteConfirm'), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('prep.delete'), style: 'destructive', onPress: remove },
    ]);
  const undo = () => {
    if (!note || !note.hidden) return;
    void setHidden(note, false).then((back) => {
      if (back.ok) setAnswer(back.value);
      else reload();
    });
  };

  const close = () => {
    const dirty = editor !== null && editor.text.trim() !== '' && editor.text !== (pinned?.body ?? '');
    if (!dirty) return setEditor(null);
    Alert.alert(t('form.discardText'), undefined, [
      { text: t('note.keepEditing'), style: 'cancel' },
      { text: t('note.discardAction'), style: 'destructive', onPress: () => setEditor(null) },
    ]);
  };

  const blocked = editor ? blockedTextReason(editor.text, TEXT_MAX_LENGTH) : undefined;
  return (
    <Section title={t('prep.heading')}>
      <Card>
        {loaded.status === 'loading' && !answer ? <LoadingLine /> : null}
        {editor ? (
          <>
            <NoteField
              label={t('prep.text')}
              hint={t('reminder.private')}
              value={editor.text}
              editable={editor.status === 'idle'}
              onChangeText={(text) => setEditor({ ...editor, text })}
              errorText={blocked && editor.text !== '' ? blocked : undefined}
            />
            {editor.status === 'unconfirmed' ? <StatusBanner message={t('state.unconfirmed')} /> : null}
            {editor.message ? <StatusBanner tone="error" message={editor.message} /> : null}
            <Row>
              <Button
                label={editor.status === 'unconfirmed' ? t('action.retry') : t('action.save')}
                onPress={save}
                disabled={blocked !== undefined || editor.status === 'sending'}
              />
              <Button label={t('action.cancel')} variant="secondary" onPress={close} />
            </Row>
          </>
        ) : pinned ? (
          <>
            <AppText>{pinned.body}</AppText>
            <AppText variant="caption" color="muted">
              {t('reminder.private')}
            </AppText>
            <Row>
              <Button label={t('action.edit')} variant="secondary" onPress={open} />
              <Button label={t('prep.delete')} variant="secondary" onPress={confirmRemove} />
            </Row>
          </>
        ) : loaded.status !== 'loading' || answer ? (
          <>
            {note?.hidden ? (
              <>
                <AppText color="muted">{t('prep.deleted')}</AppText>
                <Button label={t('action.undoDelete')} variant="secondary" onPress={undo} />
              </>
            ) : null}
            <Button label={t('prep.pin')} variant="secondary" onPress={open} />
          </>
        ) : null}
      </Card>
    </Section>
  );
}
