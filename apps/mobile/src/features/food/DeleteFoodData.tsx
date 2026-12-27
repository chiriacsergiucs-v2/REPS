// The two deletions of SCR-002 after a consent withdrawal (web: app/DeleteFoodData.tsx; ADR-049; C-FO-96, C-FO-97):
// every meal plan and the grocery list, each after its own question, permanent. The database allows them without
// consent; nothing else changes. The account route shows it, because identity does not import food. An unconfirmed
// command is resent with its operation id on the next press (ADR-010).
import { foodGrocery, foodPlans } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { Button, ConfirmDialog, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { FEATURE_F_109, FEATURE_F_118 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { useSingleFlight } from '../use-single-flight.ts';

type Delete = (opts: {
  operationId: OperationId;
  accountId: AccountId;
}) => Promise<Result<unknown, CommandError<never>>>;

type Deletion = {
  command: 'food_delete_meal_plans' | 'food_delete_grocery_list';
  send: Delete;
  label: 'account.deletePlans' | 'account.deleteList';
};

const PLANS: Deletion = {
  command: 'food_delete_meal_plans',
  send: ((opts) => foodPlans.deletePlans(opts)) as Delete,
  label: 'account.deletePlans',
};
const LIST: Deletion = {
  command: 'food_delete_grocery_list',
  send: ((opts) => foodGrocery.deleteList(opts)) as Delete,
  label: 'account.deleteList',
};
const DELETIONS: ReadonlyArray<Deletion> = [...(FEATURE_F_109 ? [PLANS] : []), ...(FEATURE_F_118 ? [LIST] : [])];

export function DeleteFoodData() {
  const { accountId, online } = useJournalContext();
  const [asked, setAsked] = useState<Deletion | null>(null);
  const [note, setNote] = useState<{ tone: 'info' | 'error'; key: MessageKey } | null>(null);
  const [busy, once] = useSingleFlight();

  if (accountId === null) return null;

  const remove = async (deletion: Deletion): Promise<void> => {
    if (!online) return setNote({ tone: 'error', key: 'error.offlineWrite' });
    const done = await runWithPending(pendingKey(accountId, deletion.command), {}, (operationId) =>
      deletion.send({ operationId, accountId }),
    );
    setNote(
      done.ok
        ? { tone: 'info', key: `${deletion.label}.done` }
        : { tone: 'error', key: baseCommandMessage(done.error, 'state.unconfirmed') ?? 'error.generic' },
    );
  };

  return (
    <>
      {DELETIONS.map((deletion) => (
        <Button
          key={deletion.command}
          label={t(deletion.label)}
          variant="secondary"
          disabled={busy}
          onPress={() => {
            setNote(null);
            setAsked(deletion);
          }}
        />
      ))}
      {note ? <StatusBanner tone={note.tone} message={t(note.key)} /> : null}
      <ConfirmDialog
        open={asked !== null}
        title={asked ? t(`${asked.label}.title`) : ''}
        body={asked ? t(`${asked.label}.body`) : ''}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setAsked(null);
          if (asked) once(() => remove(asked));
        }}
        onCancel={() => setAsked(null)}
      />
    </>
  );
}
