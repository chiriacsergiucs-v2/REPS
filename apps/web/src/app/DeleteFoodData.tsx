// The deletions of SCR-002 after a consent withdrawal (ADR-049, ADR-059; C-FO-96, C-FO-97, C-BO-04, C-BO-09): every meal plan,
// the grocery list, the body profile, every routine, and every body measurement and calorie target, each after its own question, permanent. The database allows them without consent; nothing else changes. Every
// confirmed question is a new command: a reused id could replay an old answer and delete nothing.
import { useState, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/command-message';
import { newOperationId, type CommandError } from '@reps/backend';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { bodyProfileData } from '@reps/domain-body';
import { bodyData } from '../domains/body/index.ts';
import { foodGrocery, foodPlans } from '../domains/food/index.ts';
import { deleteAllRoutines } from '../domains/strength/index.ts';
import { Button, ConfirmDialog, useToast } from '../ui-kit/index.ts';
import { useOnlineStatus } from './services.tsx';

type Delete = (opts: {
  operationId: OperationId;
  accountId: AccountId;
}) => Promise<Result<unknown, CommandError<never>>>;

type DeleteCommand =
  | 'food_delete_meal_plans'
  | 'food_delete_grocery_list'
  | 'body_delete_all_measurements'
  | 'body_delete_all_calorie_targets'
  | 'body_delete_all_profile'
  | 'strength_delete_all_routines';

interface Deletion {
  command: DeleteCommand;
  send: Delete;
  /** A second command behind the same button and question. */
  also?: { command: DeleteCommand; send: Delete };
  label:
    | 'account.deletePlans'
    | 'account.deleteList'
    | 'account.deleteMeasurements'
    | 'account.deleteProfile'
    | 'account.deleteRoutines';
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
          also: {
            command: 'body_delete_all_calorie_targets',
            send: ((opts) => bodyData.deleteAllCalorieTargets(opts)) as Delete,
          },
          label: 'account.deleteMeasurements',
        } as const,
      ]
    : []),
  {
    command: 'body_delete_all_profile',
    send: ((opts) => bodyProfileData.deleteAllProfile(opts)) as Delete,
    label: 'account.deleteProfile',
  },
  {
    command: 'strength_delete_all_routines',
    send: ((opts) => deleteAllRoutines(opts)) as Delete,
    label: 'account.deleteRoutines',
  },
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
    const run = ({ send }: { send: Delete }) => send({ operationId: newOperationId(), accountId });
    // Both are always sent, each with its own operation id; either failure is reported.
    const first = await run(deletion);
    const second = deletion.also ? await run(deletion.also) : null;
    const done = first.ok && second ? second : first;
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
