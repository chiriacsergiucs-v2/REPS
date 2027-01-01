// Deleting every body measurement and calorie target after a consent withdrawal (web: app/DeleteFoodData.tsx; ADR-059, C-BO-04, C-BO-09), after its
// own question, permanent. The database allows it without consent. The account route shows it, because identity does not
// import body. Every confirmed dialog sends new operation ids: a held id could replay an old receipt and delete nothing
// that was added since.
import { bodyData } from '@reps/domain-body';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { Button, ConfirmDialog, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { newOperationId } from '../../platform/commands.ts';
import { FEATURE_F_141 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { useSingleFlight } from '../use-single-flight.ts';

export function DeleteBodyData() {
  const { accountId, online } = useJournalContext();
  const [asked, setAsked] = useState(false);
  const [note, setNote] = useState<{ tone: 'info' | 'error'; key: MessageKey } | null>(null);
  const [busy, once] = useSingleFlight();

  if (!FEATURE_F_141 || accountId === null) return null;

  const remove = async (): Promise<void> => {
    if (!online) return setNote({ tone: 'error', key: 'error.offlineWrite' });
    // Both are always sent, each with its own new operation id; either failure is reported.
    const measurements = await bodyData.deleteAll({ operationId: newOperationId(), accountId });
    const targets = await bodyData.deleteAllCalorieTargets({ operationId: newOperationId(), accountId });
    const failed = !measurements.ok ? measurements : !targets.ok ? targets : null;
    setNote(
      failed === null
        ? { tone: 'info', key: 'account.deleteMeasurements.done' }
        : { tone: 'error', key: baseCommandMessage(failed.error, 'state.unconfirmed') ?? 'error.generic' },
    );
  };

  return (
    <>
      <Button
        label={t('account.deleteMeasurements')}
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
        title={t('account.deleteMeasurements.title')}
        body={t('account.deleteMeasurements.body')}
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
