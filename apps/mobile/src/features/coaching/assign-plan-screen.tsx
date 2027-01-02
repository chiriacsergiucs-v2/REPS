// SCR-126 Assign a plan on the phone (web: coaching/ui/AssignPlanScreen.tsx; Task 1021, F-011): one accepted client and
// one day; the latest version is assigned. An assignment gives the trainer no journal access, and the database decides
// who may be assigned (ADR-009).
import { coachingPlans, type PlanAssignment } from '@reps/domain-coaching';
import { connectionLabel, consentData } from '@reps/domain-consent';
import { formatCivilDate, t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { AppText, BackControl, Button, Card, ChoiceGroup, ConfirmDialog, Screen, StatusBanner } from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { usePlanCommand } from './plan-run.ts';

export function AssignPlanScreen({ planId }: { planId: Uuid }) {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <Assign accountId={guard.accountId} planId={planId} />;
}

function Assign({ accountId, planId }: { accountId: AccountId; planId: Uuid }) {
  const { today } = useJournalContext();
  const readPlans = useCallback(() => coachingPlans.listPlans({ trainerId: accountId }), [accountId]);
  const readGiven = useCallback(
    () => coachingPlans.listAssignments({ trainerId: accountId, planId }),
    [accountId, planId],
  );
  const readConnections = useCallback(() => consentData.listMyConnections(), []);
  const [plans, reloadPlans] = useLoad(readPlans);
  const [given, reloadGiven] = useLoad(readGiven);
  const [connections, reloadConnections] = useLoad(readConnections);
  const [clientId, setClientId] = useState<AccountId | null>(null);
  const [day, setDay] = useState('');
  const [removing, setRemoving] = useState<PlanAssignment | null>(null);
  const command = usePlanCommand(accountId);

  const clients =
    connections.status === 'ready'
      ? connections.value
          .filter((c) => c.myPosition === 'trainer')
          .map((c) => ({ id: c.clientId, label: connectionLabel(c) }))
      : [];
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
      (operationId) => coachingPlans.assignPlan(input, { operationId, accountId }),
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
    const input = { assignmentId: assignment.id };
    const done = await command.run(
      'coaching_unassign_plan',
      assignment.id,
      input,
      (operationId) => coachingPlans.unassignPlan(input, { operationId, accountId }),
      tS4('assign.removed'),
      reloadGiven,
    );
    if (done) reloadGiven();
  };

  const mine = given.status === 'ready' ? given.value : [];

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <AppText accessibilityRole="header" variant="title">
        {tS4('assign.title')}
      </AppText>
      {plans.status === 'loading' || connections.status === 'loading' ? <LoadingLine /> : null}
      {plans.status === 'error' ? <RetryBlock error={plans.error} onRetry={reloadPlans} /> : null}
      {connections.status === 'error' ? <RetryBlock error={connections.error} onRetry={reloadConnections} /> : null}
      {plans.status === 'ready' && !plan ? <AppText>{tS4('plans.gone')}</AppText> : null}
      {plan && connections.status === 'ready' ? (
        <>
          <AppText accessibilityRole="header">{plan.name}</AppText>
          {clients.length === 0 ? (
            <AppText>{tS4('assign.noClients')}</AppText>
          ) : (
            <Card>
              <ChoiceGroup
                legend={tS4('assign.client')}
                value={clientId}
                options={clients.map((c) => ({ value: c.id, label: c.label }))}
                onChange={setClientId}
              />
              <DateField label={tS4('assign.date')} value={day} onChange={setDay} initial={today} />
              <Button label={tS4('assign.submit')} disabled={command.busy} onPress={() => void assign()} />
            </Card>
          )}
          {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
          <Card>
            <AppText accessibilityRole="header">{tS4('assign.listTitle')}</AppText>
            {given.status === 'loading' ? <LoadingLine /> : null}
            {given.status === 'error' ? <RetryBlock error={given.error} onRetry={reloadGiven} /> : null}
            {given.status === 'ready' && mine.length === 0 ? <AppText>{tS4('assign.listEmpty')}</AppText> : null}
            {mine.map((a) => (
              <Card key={a.id}>
                <AppText>{rowText(a)}</AppText>
                {a.dueDate !== a.originalDueDate ? (
                  <AppText variant="caption" color="muted">
                    {tS4('assigned.moved', { date: formatCivilDate(a.originalDueDate) })}
                  </AppText>
                ) : null}
                <Button
                  variant="danger"
                  label={tS4('assign.remove')}
                  accessibilityLabel={tS4('assign.removeAccessible', { row: rowText(a) })}
                  onPress={() => setRemoving(a)}
                />
              </Card>
            ))}
          </Card>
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
    </Screen>
  );
}
