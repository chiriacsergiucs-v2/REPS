// The trainer's goal form of SCR-045 (F-093; native; web: TrainerGoalForm): a goal the trainer sets for a client whose
// nutrition is shared. It is a separate record; the client's own goal is never changed. The database decides: without an
// active nutrition grant the command is denied (ADR-009, AC-F093-07). Energy above zero in kcal or kJ, optional protein,
// carbohydrate and fat in grams, a start date; nothing is suggested, computed or prefilled, and nothing is clamped (QG-15).
// One operation id per intended action is kept across an unconfirmed or offline retry (ADR-010).
import { foodTrainerReads, validateGoalInput, type GoalField, type GoalInput } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { Button, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { Section } from '../ui.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { baseCommandMessage } from '../food/forms.ts';
import { emptyGoalDraft, GoalFields, type GoalDraft } from '../food/GoalFields.tsx';

/** The message of a failed trainer goal command (QG-15); `consent_required` is the client's missing consent. */
function goalMessage(error: CommandError<{ kind: string }>): MessageKey {
  if (error.kind === 'consent_required') return 'tfood.goal.clientConsent';
  const shared = baseCommandMessage(error);
  if (shared) return shared;
  switch (error.kind) {
    case 'denied':
      return 'error.denied';
    case 'invalid':
      return 'food.goals.invalid';
    default:
      return 'error.generic';
  }
}

export function TrainerGoalForm(props: {
  accountId: AccountId;
  clientId: AccountId;
  today: CivilDate;
  online: boolean;
}) {
  const { accountId, clientId, today, online } = props;
  const [draft, setDraft] = useState<GoalDraft>(() => emptyGoalDraft(today));
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState<GoalField[]>([]);
  const [busy, once] = useSingleFlight();
  const update = (next: Partial<GoalDraft>) => {
    setSaved(false);
    setMessage(null);
    setProblems([]);
    setDraft((d) => ({ ...d, ...next }));
  };
  const submit = async () => {
    setSaved(false);
    if (!online) return setMessage(t('error.offlineWrite'));
    const checked = validateGoalInput(draft);
    setProblems(checked.ok ? [] : checked.error.map((problem) => problem.field));
    if (!checked.ok) return setMessage(t('food.goals.invalid'));
    const input: GoalInput = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_trainer_goal', clientId, input.effectiveFrom, input.energy.value),
      { clientId, input },
      (operationId) => foodTrainerReads.saveTrainerGoal({ clientId, input }, { operationId, accountId }),
    );
    if (!done.ok) {
      const error = done.error;
      if (error.kind === 'invalid' && 'field' in error) setProblems([error.field as GoalField]);
      return setMessage(t(goalMessage(error)));
    }
    setMessage(null);
    setSaved(true);
  };
  return (
    <Section title={t('tfood.goal.title')}>
      <GoalFields draft={draft} today={today} problems={problems} onChange={update} />
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {saved ? <StatusBanner message={t('tfood.goal.saved')} /> : null}
      <Button label={t('tfood.goal.save')} disabled={busy} onPress={() => once(submit)} />
    </Section>
  );
}
