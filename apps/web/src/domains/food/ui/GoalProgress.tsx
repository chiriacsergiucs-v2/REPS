// Goal progress of SCR-011 (F-093; screens.md › SCR-011; D-482): the day's logged energy against the person's own goal
// and, labelled, against a goal a trainer set. A day with no entry in the goal's unit shows no line: nothing is
// converted (D-302). The link opens SCR-056. Passed to the day as a slot only when F-093 is enabled (ADR-015).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { ProgressRing } from '../../../ui-kit/index.ts';
import type { CivilDate } from '@reps/shared/time';
import { formatEnergy, goalProgress, resolveGoal, type DayTotals, type FoodGoal } from '@reps/domain-food/model';
import { energyText, type FoodContext } from './shared.ts';
import { ReadError } from './ReadError.tsx';
import './food.css';

export function GoalProgress(
  props: FoodContext & { date: CivilDate; totals: DayTotals | null; reloadKey: number },
): ReactElement {
  const { data, nav, date, totals, reloadKey } = props;
  const [goals, setGoals] = useState<FoodGoal[]>([]);
  const [error, setError] = useState<{ readonly kind: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.getGoals().then((result) => {
      if (!live) return;
      setGoals(result.ok ? result.value : []);
      setError(result.ok ? null : result.error);
    });
    return () => {
      live = false;
    };
  }, [data, reloadKey, attempt]);
  const lines = (['client', 'trainer'] as const).flatMap((setBy) => {
    const goal = resolveGoal({ goals, date, setBy });
    const progress = goal && totals ? goalProgress({ goal, totals }) : null;
    return goal && progress ? [{ setBy, goal, progress }] : [];
  });
  return (
    <div>
      {error ? <ReadError error={error} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {lines.map(({ setBy, goal, progress }) => (
        <div key={setBy} className="food__goal">
          <ProgressRing
            fraction={Number(progress.total) / Number(progress.goal)}
            tone={setBy === 'trainer' ? 'exercise' : 'move'}
          />
          <p className="food__totals">
            {setBy === 'trainer' ? <span>{t('food.goals.trainerLabel')}</span> : null}
            {setBy === 'trainer' ? ' ' : null}
            {t('food.progress.goal', {
              logged: formatEnergy(progress.total),
              goal: energyText(goal.energy.value, goal.energy.unit),
            })}
          </p>
        </div>
      ))}
      <a className="link link--standalone" href={nav.href(nav.goals())}>
        {t('food.goals.link')}
      </a>
    </div>
  );
}
