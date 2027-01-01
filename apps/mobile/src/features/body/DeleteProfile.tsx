// Deleting the body profile after a consent withdrawal (web: app/DeleteFoodData.tsx; ADR-063, ADR-028), after its own
// question, permanent. The database allows it without consent. Every confirmed dialog is a new command: a reused id
// could replay an old receipt and delete nothing.
import { bodyProfileData } from '@reps/domain-body';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { Button, ConfirmDialog, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { newOperationId } from '../../platform/commands.ts';
import { useJournalContext } from '../journal-context.ts';
import { useSingleFlight } from '../use-single-flight.ts';

export function DeleteProfile() {
  const { accountId, online } = useJournalContext();
  const [asked, setAsked] = useState(false);
  const [note, setNote] = useState<{ tone: 'info' | 'error'; key: MessageKey } | null>(null);
  const [busy, once] = useSingleFlight();

  if (accountId === null) return null;

  const remove = async (): Promise<void> => {
    if (!online) return setNote({ tone: 'error', key: 'error.offlineWrite' });
    const done = await bodyProfileData.deleteAllProfile({ operationId: newOperationId(), accountId });
    setNote(
      done.ok
        ? { tone: 'info', key: 'account.deleteProfile.done' }
        : { tone: 'error', key: baseCommandMessage(done.error, 'state.unconfirmed') ?? 'error.generic' },
    );
  };

  return (
    <>
      <Button
        label={t('account.deleteProfile')}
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
        title={t('account.deleteProfile.title')}
        body={t('account.deleteProfile.body')}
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
