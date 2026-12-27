// The pinned preparation note of a pair (F-068, BR-031; native counterpart of CMP-185 and SCR-043): the one trainer-only cue,
// "Doar tu vezi asta." One operation id per intended save, kept across retries (BR-019). Delete asks first and can be undone
// until the page is left (D-348). A stale save keeps the typed text, says the cue changed elsewhere and lets the trainer
// save it over the current revision or take the server's (owner decision 2026-12-22; one cue per pair, F-068 E2). The
// database decides who reads and writes the cue (ADR-009).
import { checkText, coachingData, TEXT_MAX_LENGTH, type PreparationNote } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { AppText, Button, Card, StatusBanner, TextButton } from '@reps/ui-native';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { LoadingLine, NoteField, Row, Section } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useLoad } from '../useLoad.ts';
import { blockedTextReason, commandText } from './text.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { ConflictPanel } from '../ConflictPanel.tsx';

type Editor = {
  text: string;
  base: number;
  opId: OperationId;
  status: 'idle' | 'sending' | 'unconfirmed';
  message: string | null;
  /** The server's cue after a stale save, until the trainer chooses. */
  conflict: PreparationNote | null;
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
      conflict: null,
    });

  const save = () => {
    if (!editor || editor.status === 'sending') return;
    const check = checkText(editor.text, TEXT_MAX_LENGTH);
    if (check.kind !== 'ok') return;
    const current: Editor = { ...editor, conflict: null };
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
          // F-068 E2: the typed text stays; saving over the current cue is a new payload, so it takes a new id.
          const cur = e.current as PreparationNote | null;
          setAnswer(cur);
          reload();
          const next = { ...current, opId: newOperationId(), status: 'idle' as const };
          // No current cue (it went meanwhile): the next save starts from nothing.
          setEditor(
            cur ? { ...next, base: cur.revision, conflict: cur } : { ...next, base: 0, message: commandText(e) },
          );
        } else {
          setEditor({ ...current, opId: newOperationId(), status: 'idle', message: commandText(e) });
        }
      });
  };

  // Delete and Undo: one operation id per intended action (the direction from one revision), kept while the answer is
  // unknown and dropped after a definitive one (BR-019); a second press while one is in flight is ignored.
  const ops = useRef(new Map<string, OperationId>());
  const hiding = useRef(false);
  const [failure, setFailure] = useState<string | null>(null);
  const setHidden = async (target: PreparationNote, hidden: boolean) => {
    if (hiding.current) return;
    hiding.current = true;
    setFailure(null);
    const key = `${hidden ? 'delete' : 'undo'}:${target.revision}`;
    const operationId = ops.current.get(key) ?? newOperationId();
    ops.current.set(key, operationId);
    let result;
    try {
      result = await coachingData.setPreparationNoteHidden(
        { relationshipId, baseRevision: target.revision, hidden },
        { operationId, accountId },
      );
    } finally {
      hiding.current = false;
    }
    if (result.ok) {
      ops.current.delete(key);
      setAnswer(result.value);
      if (hidden) AccessibilityInfo.announceForAccessibility(t('prep.deleted'));
      return;
    }
    const kind = result.error.kind;
    if (kind !== 'unconfirmed' && kind !== 'offline') ops.current.delete(key);
    setFailure(kind === 'unconfirmed' ? t('state.unconfirmed') : commandText(result.error));
    reload();
  };

  const remove = () => {
    if (pinned) void setHidden(pinned, true);
  };
  const confirmRemove = () =>
    Alert.alert(t('prep.deleteConfirm'), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('prep.delete'), style: 'destructive', onPress: remove },
    ]);
  const undo = () => {
    if (note && note.hidden) void setHidden(note, false);
  };

  const dirty = editor !== null && editor.text.trim() !== '' && editor.text !== (pinned?.body ?? '');
  // An unconfirmed save asks too: a later read may show the typed text while its answer is still unknown.
  useConfirmLeave(dirty || editor?.status === 'unconfirmed');
  const close = () => {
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
            {editor.conflict ? (
              <ConflictPanel onReapply={save} onDrop={() => setEditor(null)} disabled={blocked !== undefined}>
                <AppText color="muted">{t('conflict.current')}</AppText>
                <AppText>{editor.conflict.hidden ? t('prep.deleted') : editor.conflict.body}</AppText>
              </ConflictPanel>
            ) : (
              <Row>
                <Button
                  variant="secondary"
                  label={editor.status === 'unconfirmed' ? t('action.retry') : t('action.save')}
                  onPress={save}
                  disabled={blocked !== undefined || editor.status === 'sending'}
                />
                <Button label={t('action.cancel')} variant="secondary" onPress={close} />
              </Row>
            )}
          </>
        ) : loaded.status === 'error' && !answer ? (
          // A failed read is not "no note": offering to pin here could replace the cue the server holds.
          <RetryBlock onRetry={reload} error={loaded.error} />
        ) : pinned ? (
          <>
            <AppText>{pinned.body}</AppText>
            <AppText variant="caption" color="muted">
              {t('reminder.private')}
            </AppText>
            <Row>
              <Button label={t('action.edit')} variant="secondary" onPress={open} />
              <Button label={t('prep.delete')} variant="danger" onPress={confirmRemove} />
            </Row>
          </>
        ) : loaded.status !== 'loading' || answer ? (
          <>
            {note?.hidden ? (
              <>
                <AppText color="muted">{t('prep.deleted')}</AppText>
                <TextButton label={t('action.undoDelete')} onPress={undo} />
              </>
            ) : null}
            <Button label={t('prep.pin')} variant="secondary" onPress={open} />
          </>
        ) : null}
        {failure ? <StatusBanner tone="error" message={failure} /> : null}
      </Card>
    </Section>
  );
}
