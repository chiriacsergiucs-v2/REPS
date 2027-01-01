// Deleting every routine after a consent withdrawal (web: app/DeleteFoodData.tsx; ADR-028), after its own question,
// permanent. The database allows it without consent. The account route shows it, because identity does not import
// strength. Every confirmed dialog is a new command: a reused id could replay an old receipt and delete nothing.
import { deleteAllRoutines } from '@reps/domain-strength';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { Button, ConfirmDialog, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { newOperationId } from '../../platform/commands.ts';
import { useJournalContext } from '../journal-context.ts';
import { useSingleFlight } from '../use-single-flight.ts';

export function DeleteRoutines() {
  const { accountId, online } = useJournalContext();
  const [asked, setAsked] = useState(false);
  const [note, setNote] = useState<{ tone: 'info' | 'error'; key: MessageKey } | null>(null);
  const [busy, once] = useSingleFlight();

  if (accountId === null) return null;

  const remove = async (): Promise<void> => {
    if (!online) return setNote({ tone: 'error', key: 'error.offlineWrite' });
    const done = await deleteAllRoutines({ operationId: newOperationId(), accountId });
    setNote(
      done.ok
        ? { tone: 'info', key: 'account.deleteRoutines.done' }
        : { tone: 'error', key: baseCommandMessage(done.error, 'state.unconfirmed') ?? 'error.generic' },
    );
  };

  return (
    <>
      <Button
        label={t('account.deleteRoutines')}
        variant="secondary"
        disabled={busy}
        onPress={() => {
          setNote(null);
          setAsked(true);
        }}
      />
      {note ? <StatusBanner tone={note.tone} message={t(note.key)} /> : null}
      <ConfirmDialog
        open={asked}
        title={t('account.deleteRoutines.title')}
        body={t('account.deleteRoutines.body')}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setAsked(false);
          once(remove);
        }}
        onCancel={() => setAsked(false)}
      />
    </>
  );
}
