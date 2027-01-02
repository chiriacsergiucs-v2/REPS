// SCR-126 Assign a plan (Task 1021, F-011): one accepted client and one day; the latest version is assigned. The list
// shows what this plan already gave and lets the trainer take an assignment back. An assignment gives the trainer no
// journal access, and the database decides who may be assigned (ADR-009).
import { useCallback, useState, type ReactElement } from 'react';
import type { CoachingPlans, PlanAssignment } from '@reps/domain-coaching';
import { formatCivilDate, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import {
  Button,
  CommandMessage,
  ChoiceGroup,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useFocusAfterRemoval,
  useLoad,
} from '../../../ui-kit/index.ts';
import { usePlanCommand } from './plan-run.ts';
import './coaching.css';

export interface AssignPlanScreenProps {
  data: CoachingPlans;
  accountId: AccountId;
  planId: Uuid;
  /** The accepted clients of the signed-in trainer. */
  clients: ReadonlyArray<{ id: AccountId; label: string }>;
}

export function AssignPlanScreen({ data, accountId, planId, clients }: AssignPlanScreenProps): ReactElement {
  const readPlans = useCallback(() => data.listPlans({ trainerId: accountId }), [data, accountId]);
  const readGiven = useCallback(
    () => data.listAssignments({ trainerId: accountId, planId }),
    [data, accountId, planId],
  );
  const [plans, reloadPlans] = useLoad(readPlans);
  const [given, reloadGiven] = useLoad(readGiven);
  const [clientId, setClientId] = useState<AccountId | null>(null);
  const [day, setDay] = useState('');
  const [removing, setRemoving] = useState<PlanAssignment | null>(null);
  const command = usePlanCommand(accountId);
  const watchRemoval = useFocusAfterRemoval();
  const plan = plans.status === 'ready' ? plans.value.find((p) => p.id === planId) : undefined;
  const rowText = (a: PlanAssignment): string =>
    tS4('assign.row', {
      client: clients.find((c) => c.id === a.clientId)?.label ?? '',
      date: formatCivilDate(a.dueDate),
    });

  const assign = async (): Promise<void> => {
    if (!clientId) return command.setMessage({ tone: 'error', text: tS4('assign.needClient') });
    const date = parseCivilDate(day);
    if (!date.ok) return command.setMessage({ tone: 'error', text: tS4('assign.needDate') });
    const input = { planId, clientId, dueDate: date.value };
    const done = await command.run(
      'coaching_assign_plan',
      planId,
      input,
      (operationId) => data.assignPlan(input, { operationId, accountId }),
      tS4('assign.done'),
    );
    if (done) {
      setDay('');
      reloadGiven();
    }
  };

  const remove = async (): Promise<void> => {
    const assignment = removing;
    if (!assignment) return;
    setRemoving(null);
    watchRemoval(document.querySelector(`[data-row="${assignment.id}"]`), () =>
      document.getElementById('assigned-list'),
    );
    const input = { assignmentId: assignment.id };
    const done = await command.run(
      'coaching_unassign_plan',
      assignment.id,
      input,
      (operationId) => data.unassignPlan(input, { operationId, accountId }),
      tS4('assign.removed'),
      reloadGiven,
    );
    if (done) reloadGiven();
  };

  const mine = given.status === 'ready' ? given.value : [];

  return (
    <div className="screen coaching">
      <ScreenTitle>{tS4('assign.title')}</ScreenTitle>
      {plans.status === 'loading' ? <LoadingState rows={2} /> : null}
      {plans.status === 'error' ? <ReadError text={readFailureText(plans.error)} onRetry={reloadPlans} /> : null}
      {plans.status === 'ready' && !plan ? <EmptyState text={tS4('plans.gone')} /> : null}
      {plan ? (
        <>
          <p className="clients__name">{plan.name}</p>
          {clients.length === 0 ? (
            <EmptyState text={tS4('assign.noClients')} />
          ) : (
            <form
              noValidate
              className="coaching__composer coaching__section"
              onSubmit={(event) => {
                event.preventDefault();
                void assign();
              }}
            >
              <ChoiceGroup
                legend={tS4('assign.client')}
                value={clientId}
                options={clients.map((c) => ({ value: c.id, label: c.label }))}
                onChange={setClientId}
              />
              <TextField type="date" label={tS4('assign.date')} value={day} onChange={setDay} />
              <Button variant="primary" type="submit" busy={command.busy}>
                {tS4('assign.submit')}
              </Button>
            </form>
          )}
          <CommandMessage message={command.message} />
          <section className="coaching__section" aria-labelledby="assigned-list">
            <h2 id="assigned-list" tabIndex={-1}>
              {tS4('assign.listTitle')}
            </h2>
            {given.status === 'loading' ? <LoadingState rows={2} /> : null}
            {given.status === 'error' ? <ReadError text={readFailureText(given.error)} onRetry={reloadGiven} /> : null}
            {given.status === 'ready' && mine.length === 0 ? <EmptyState text={tS4('assign.listEmpty')} /> : null}
            {mine.map((a) => (
              <div key={a.id} data-row={a.id} className="coaching__item">
                <p className="clients__name">{rowText(a)}</p>
                {a.dueDate !== a.originalDueDate ? (
                  <p className="coaching__meta">
                    {tS4('assigned.moved', { date: formatCivilDate(a.originalDueDate) })}
                  </p>
                ) : null}
                <Button
                  variant="text"
                  accessibleName={tS4('assign.removeAccessible', { row: rowText(a) })}
                  onPress={() => setRemoving(a)}
                >
                  {tS4('assign.remove')}
                </Button>
              </div>
            ))}
          </section>
        </>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={tS4('assign.removeTitle')}
        body={tS4('assign.removeBody')}
        confirmLabel={tS4('assign.remove')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
