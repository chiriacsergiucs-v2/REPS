// The native goals screen (F-093 Personal goals; web: SCR-056): the person's own goal, the goal a trainer set while the
// nutrition grant stands (labelled as the trainer's), and the form to set the own goal. The save is confirmed before the list
// changes (F-004). Amounts only: nothing is suggested, computed or prefilled, and no reference value is coded.
import { t } from '@reps/i18n';
import {
  foodData,
  resolveGoal,
  validateGoalInput,
  type FoodGoal,
  type GoalField,
  type GoalInput,
} from '@reps/domain-food';
import { AppText, BackControl, Button, Card, HeroImage, Screen, StatusBanner, useTheme } from '@reps/ui-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { foodRoutes } from '../routes.ts';
import { FEATURE_F_106, FEATURE_F_107 } from '../feature-constants.ts';
import { BudgetSection } from './BudgetSection.tsx';
import { MealTargetsSection } from './MealTargetsSection.tsx';
import { TargetsSection } from './TargetsSection.tsx';
import { energyText } from './shared.ts';
import { emptyGoalDraft, GoalFields, type GoalDraft } from './GoalFields.tsx';
import { goalMessage } from '@reps/app-core/food';

export function GoalsScreen() {
  const { accountId, online, today } = useJournalContext();
  const theme = useTheme();
  const [goals, setGoals] = useState<FoodGoal[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<GoalDraft>(() => emptyGoalDraft(today));
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState<GoalField[]>([]);
  const [busy, once] = useSingleFlight();
  // One guard for the four forms of the screen (the own goal, the meal and nutrient targets and the weekly budget).
  const [dirty, setDirty] = useState({ goal: false, meal: false, target: false, budget: false });
  const mark = useCallback(
    (form: 'goal' | 'meal' | 'target' | 'budget', on: boolean) => setDirty((d) => ({ ...d, [form]: on })),
    [],
  );
  useConfirmLeave(dirty.goal || dirty.meal || dirty.target || dirty.budget);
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
  const update = (next: Partial<GoalDraft>) => {
    setSaved(false);
    setMessage(null);
    setProblems([]);
    mark('goal', true);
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
      pendingKey(accountId, 'food_save_goal', input.effectiveFrom, input.energy.value),
      input,
      (operationId) => foodData.saveGoal(input, { operationId, accountId }),
    );
    if (!done.ok) {
      const error = done.error;
      if (error.kind === 'invalid' && 'field' in error) setProblems([error.field as GoalField]);
      return setMessage(t(goalMessage(error)));
    }
    setMessage(null);
    setSaved(true);
    mark('goal', false);
    reload();
  };

  const own = goals ? resolveGoal({ goals, date: today, setBy: 'client' }) : null;
  const trainer = goals ? resolveGoal({ goals, date: today, setBy: 'trainer' }) : null;
  // Its own key: MealTargetsSection beside it is keyed by the account alone.
  const budgetKey = `budget-${accountId}`;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="obiective" variant="thumb" />
        <View style={{ flex: 1, gap: theme.spacing.space1 }}>
          <AppText variant="title" accessibilityRole="header">
            {t('food.goals.title')}
          </AppText>
          <AppText variant="caption" color="muted">
            {t('food.goals.intro')}
          </AppText>
        </View>
      </View>
      {failed ? <RetryBlock error={failed.error} onRetry={reload} /> : null}
      <Card>
        {own ? (
          <AppText accessibilityRole="header" size={18}>
            {t('food.goals.current', { energy: energyText(own.energy.value, own.energy.unit) })}
          </AppText>
        ) : null}
        {goals && !own && !trainer ? <AppText color="muted">{t('food.goals.none')}</AppText> : null}
        {trainer ? (
          <AppText>
            {t('food.goals.trainer', { energy: energyText(trainer.energy.value, trainer.energy.unit) })}
          </AppText>
        ) : null}
        <GoalFields draft={draft} today={today} problems={problems} onChange={update} onSubmit={() => once(submit)} />
        {message ? <StatusBanner tone="error" message={message} /> : null}
        {saved ? <StatusBanner message={t('food.goals.saved')} /> : null}
        <Button label={t('food.goals.save')} disabled={busy} onPress={() => once(submit)} />
      </Card>
      <Card>
        <TargetsSection accountId={accountId} onDirty={(on) => mark('target', on)} />
      </Card>
      {FEATURE_F_107 ? (
        <Card>
          <BudgetSection key={budgetKey} accountId={accountId} onDirty={(on) => mark('budget', on)} />
        </Card>
      ) : null}
      {FEATURE_F_106 ? (
        <MealTargetsSection key={accountId} accountId={accountId} onDirty={(on) => mark('meal', on)} />
      ) : null}
    </Screen>
  );
}
