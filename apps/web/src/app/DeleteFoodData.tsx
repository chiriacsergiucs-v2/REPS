// The deletions of SCR-002 after a consent withdrawal (ADR-049, ADR-059; C-FO-96, C-FO-97, C-BO-04): every meal plan,
// the grocery list and every body measurement, each after its own question, permanent. The database allows them without consent; nothing else changes. An
// unconfirmed command is resent with its operation id on the next press (ADR-010).
import { useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { bodyData } from '../domains/body/index.ts';
import { foodGrocery, foodPlans } from '../domains/food/index.ts';
import { Button, ConfirmDialog, useToast } from '../ui-kit/index.ts';
import { useOnlineStatus } from './services.tsx';

type Delete = (opts: {
  operationId: OperationId;
  accountId: AccountId;
}) => Promise<Result<unknown, CommandError<never>>>;

interface Deletion {
  command: 'food_delete_meal_plans' | 'food_delete_grocery_list' | 'body_delete_all_measurements';
  send: Delete;
  label: 'account.deletePlans' | 'account.deleteList' | 'account.deleteMeasurements';
}

const DELETIONS: ReadonlyArray<Deletion> = [
  ...(__FEATURE_F_109__
    ? [
        {
          command: 'food_delete_meal_plans',
          send: ((opts) => foodPlans.deletePlans(opts)) as Delete,
          label: 'account.deletePlans',
        } as const,
      ]
    : []),
  ...(__FEATURE_F_118__
    ? [
        {
          command: 'food_delete_grocery_list',
          send: ((opts) => foodGrocery.deleteList(opts)) as Delete,
          label: 'account.deleteList',
        } as const,
      ]
    : []),
  ...(__FEATURE_F_141__
    ? [
        {
          command: 'body_delete_all_measurements',
          send: ((opts) => bodyData.deleteAll(opts)) as Delete,
          label: 'account.deleteMeasurements',
        } as const,
      ]
    : []),
];

export function DeleteFoodData({ accountId }: { accountId: AccountId }): ReactElement {
  const [asked, setAsked] = useState<Deletion | null>(null);
  const [busy, setBusy] = useState<Deletion['command'] | null>(null);
  const [failure, setFailure] = useState<MessageKey | null>(null);
  const online = useOnlineStatus();
  const toast = useToast();

  const remove = async (deletion: Deletion) => {
    setAsked(null);
    setFailure(null);
    if (!online) return setFailure('error.offlineWrite');
    setBusy(deletion.command);
    const done = await runWithPending(pendingKey(accountId, deletion.command), {}, (operationId) =>
      deletion.send({ operationId, accountId }),
    );
    setBusy(null);
    if (!done.ok) return setFailure(baseCommandMessage(done.error, 'state.unconfirmed') ?? 'error.generic');
    toast.show({ text: t(`${deletion.label}.done`), tone: 'info' });
  };

  return (
    <>
      {DELETIONS.map((deletion) => (
        <Button
          key={deletion.command}
          variant="secondary"
          busy={busy === deletion.command}
          onPress={() => setAsked(deletion)}
        >
          {t(deletion.label)}
        </Button>
      ))}
      {failure ? <p role="alert">{t(failure)}</p> : null}
      <ConfirmDialog
        open={asked !== null}
        title={asked ? t(`${asked.label}.title`) : ''}
        body={asked ? t(`${asked.label}.body`) : ''}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => asked && void remove(asked)}
        onCancel={() => setAsked(null)}
      />
    </>
  );
}
