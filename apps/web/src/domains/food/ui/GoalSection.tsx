// Goal section of SCR-056 (F-093; screens.md › SCR-056; D-482, D-485): the person's own goal, the goal a trainer set
// while the nutrition grant stands (labelled as the trainer's), and the form to set the own goal. The save is confirmed
// before the list changes (F-004). Amounts only: no recommendation and no reference value.
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import { EmptyState, LoadingState, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import { resolveGoal, type FoodGoal, type GoalInput } from '@reps/domain-food/model';
import { GoalForm } from './GoalForm.tsx';
import { energyText, type FoodContext } from './shared.ts';
import './food.css';

export function GoalSection(props: FoodContext): ReactElement {
  const { data, accountId, today, online } = props;
  const [goals, setGoals] = useState<FoodGoal[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.getGoals().then((result) => {
      if (!live) return;
      if (result.ok) {
        setGoals(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, attempt]);

  const save = async (input: GoalInput) => {
    const saved = await runWithPending(
      pendingKey(accountId, 'food_save_goal', input.effectiveFrom, input.energy.value),
      input,
      (operationId) => data.saveGoal(input, { operationId, accountId }),
    );
    if (!saved.ok) return saved.error;
    reload();
    return null;
  };

  const own = goals ? resolveGoal({ goals, date: today, setBy: 'client' }) : null;
  const trainer = goals ? resolveGoal({ goals, date: today, setBy: 'trainer' }) : null;
  return (
    <section className="food__section card" aria-labelledby="food-goals-title">
      <h2 id="food-goals-title" className="food__section-title">
        {t('food.goals.daily')}
      </h2>
      {goals === null && !failed ? <LoadingState rows={2} /> : null}
      {failed ? (
        <ReadError
          text={readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {goals && !own && !trainer ? <EmptyState text={t('food.goals.none')} /> : null}
      {own ? (
        <p className="food__totals">
          {t('food.goals.current', { energy: energyText(own.energy.value, own.energy.unit) })}
        </p>
      ) : null}
      {trainer ? (
        <p className="food__totals">
          {t('food.goals.trainer', { energy: energyText(trainer.energy.value, trainer.energy.unit) })}
        </p>
      ) : null}
      <details className="food__disclosure">
        <summary>{t('food.goals.open')}</summary>
        <GoalForm
          defaultFrom={today}
          submitLabel={t('food.goals.save')}
          savedText={t('food.goals.saved')}
          online={online}
          onSave={save}
        />
      </details>
    </section>
  );
}
