// The native goals screen (F-093 Personal goals; web: SCR-056): the person's own goal, the goal a trainer set while the
// nutrition grant stands (labelled as the trainer's), and the form to set the own goal. The save is confirmed before the list
// changes (F-004). Amounts only: nothing is suggested, computed or prefilled, and no reference value is coded.
import { t, type MessageKey } from '@reps/i18n';
import {
  foodData,
  resolveGoal,
  validateGoalInput,
  type EnergyUnit,
  type FoodGoal,
  type GoalInput,
} from '@reps/domain-food';
import { AppText, Button, ChoiceGroup, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { readFailureText } from '../read-failure.ts';
import { useCallback, useEffect, useState } from 'react';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { DateField } from '../DateField.tsx';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { FEATURE_F_106 } from '../feature-constants.ts';
import { MealTargetsSection } from './MealTargetsSection.tsx';
import { TargetsSection } from './TargetsSection.tsx';
import { energyText, UNIT_KEY } from './shared.ts';

const UNITS: ReadonlyArray<EnergyUnit> = ['kcal', 'kJ'];

type Draft = {
  energy: string;
  unit: EnergyUnit | null;
  proteinG: string;
  fatG: string;
  carbohydrateG: string;
  effectiveFrom: string;
};

/** The message of a failed goal command (QG-15). */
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
      return 'consent.required';
    default:
      return 'error.generic';
  }
}

export function GoalsScreen() {
  const { accountId, online, today } = useJournalContext();
  const [goals, setGoals] = useState<FoodGoal[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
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
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void foodData.getGoals().then((result) => {
      if (!live) return;
      if (result.ok) {
        setGoals(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [attempt]);

  if (accountId === null) return null;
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
      pendingKey(accountId, 'food_save_goal', input.effectiveFrom, input.energy.value),
      input,
      (operationId) => foodData.saveGoal(input, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(t(goalMessage(done.error)));
    setMessage(null);
    setSaved(true);
    reload();
  };

  const own = goals ? resolveGoal({ goals, date: today, setBy: 'client' }) : null;
  const trainer = goals ? resolveGoal({ goals, date: today, setBy: 'trainer' }) : null;
  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title">{t('food.goals.title')}</AppText>
      {failed ? <StatusBanner tone="error" message={readFailureText(failed.error)} /> : null}
      {goals && !own && !trainer ? <AppText color="muted">{t('food.goals.none')}</AppText> : null}
      {own ? (
        <AppText>{t('food.goals.current', { energy: energyText(own.energy.value, own.energy.unit) })}</AppText>
      ) : null}
      {trainer ? (
        <AppText>{t('food.goals.trainer', { energy: energyText(trainer.energy.value, trainer.energy.unit) })}</AppText>
      ) : null}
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
      {saved ? <StatusBanner message={t('food.goals.saved')} /> : null}
      <Button label={t('food.goals.save')} onPress={() => void submit()} />
      {FEATURE_F_106 ? <MealTargetsSection key={accountId} accountId={accountId} /> : null}
      <TargetsSection accountId={accountId} />
    </Screen>
  );
}
