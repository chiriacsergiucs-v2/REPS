// The trainer's goal form of SCR-045 (F-093; native; web: TrainerGoalForm): a goal the trainer sets for a client whose
// nutrition is shared. It is a separate record; the client's own goal is never changed. The database decides: without an
// active nutrition grant the command is denied (ADR-009, AC-F093-07). Energy above zero in kcal or kJ, optional protein,
// carbohydrate and fat in grams, a start date; nothing is suggested, computed or prefilled, and nothing is clamped (QG-15).
// One operation id per intended action is kept across an unconfirmed or offline retry (ADR-010).
import { foodTrainerReads, validateGoalInput, type EnergyUnit, type GoalInput } from '@reps/domain-food';
import { t, type MessageKey } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { Button, ChoiceGroup, StatusBanner, TextField } from '@reps/ui-native';
import { useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { Section } from '../ui.tsx';
import { UNIT_KEY } from '../food/shared.ts';

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];

type Draft = {
  energy: string;
  unit: EnergyUnit | null;
  proteinG: string;
  fatG: string;
  carbohydrateG: string;
  effectiveFrom: string;
};

/** The message of a failed trainer goal command (QG-15); `consent_required` is the client's missing consent. */
function goalMessage(error: CommandError<{ kind: string }>): MessageKey {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'denied':
      return 'error.denied';
    case 'invalid':
      return 'food.goals.invalid';
    case 'consent_required':
      return 'tfood.goal.clientConsent';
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
  const [draft, setDraft] = useState<Draft>({
    energy: '',
    unit: null,
    proteinG: '',
    fatG: '',
    carbohydrateG: '',
    effectiveFrom: today,
  });
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const update = (next: Partial<Draft>) => {
    setSaved(false);
    setMessage(null);
    setDraft((d) => ({ ...d, ...next }));
  };
  const submit = async () => {
    setSaved(false);
    if (!online) return setMessage(t('error.offlineWrite'));
    const checked = validateGoalInput(draft);
    if (!checked.ok) return setMessage(t('food.goals.invalid'));
    const input: GoalInput = checked.value;
    const done = await runWithPending(
      pendingKey(accountId, 'food_set_trainer_goal', clientId, input.effectiveFrom, input.energy.value),
      { clientId, input },
      (operationId) => foodTrainerReads.saveTrainerGoal({ clientId, input }, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(t(goalMessage(done.error)));
    setMessage(null);
    setSaved(true);
  };
  return (
    <Section title={t('tfood.goal.title')}>
      <TextField
        label={t('food.goals.energy')}
        value={draft.energy}
        keyboardType="decimal-pad"
        onChangeText={(energy) => update({ energy })}
      />
      <ChoiceGroup
        legend={t('food.form.unit')}
        value={draft.unit}
        options={UNITS.map((u) => ({ value: u, label: t(UNIT_KEY[u]) }))}
        onChange={(unit) => update({ unit })}
      />
      <TextField
        label={t('food.goals.protein')}
        value={draft.proteinG}
        keyboardType="decimal-pad"
        onChangeText={(proteinG) => update({ proteinG })}
      />
      <TextField
        label={t('food.goals.carbs')}
        value={draft.carbohydrateG}
        keyboardType="decimal-pad"
        onChangeText={(carbohydrateG) => update({ carbohydrateG })}
      />
      <TextField
        label={t('food.goals.fat')}
        value={draft.fatG}
        keyboardType="decimal-pad"
        onChangeText={(fatG) => update({ fatG })}
      />
      <DateField
        label={t('food.goals.from')}
        initial={today}
        value={draft.effectiveFrom}
        onChange={(effectiveFrom) => update({ effectiveFrom })}
      />
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {saved ? <StatusBanner message={t('tfood.goal.saved')} /> : null}
      <Button label={t('tfood.goal.save')} onPress={() => void submit()} />
    </Section>
  );
}
