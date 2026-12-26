// Goal progress of SCR-011 (F-093; screens.md › SCR-011; D-482): the day's logged energy against the person's own goal
// and, labelled, against a goal a trainer set. A day with no entry in the goal's unit shows no line: nothing is
// converted (D-302). The link opens SCR-056. Passed to the day as a slot only when F-093 is enabled (ADR-015).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { formatEnergy, goalProgress, resolveGoal, type DayTotals, type FoodGoal } from '@reps/domain-food/model';
import { DayTotalsLines } from './FoodDayScreen.tsx';
import { EnergyGoal } from './EnergyGoal.tsx';
import { energyText, type FoodContext } from './shared.ts';
import { readFailureText, ReadError } from '../../../ui-kit/index.ts';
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
  // A unit's logged figure is written once: in the first block of that unit, not again in the totals line.
  const units = new Set(lines.map(({ goal }) => goal.energy.unit));
  return (
    <div>
      {error ? <ReadError text={readFailureText(error)} onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {totals ? <DayTotalsLines totals={totals} shown={units} /> : null}
      {lines.map(({ setBy, goal, progress }, index) => {
        const { unit, value } = goal.energy;
        const repeated = lines.slice(0, index).some((line) => line.goal.energy.unit === unit);
        return (
          <div key={setBy} className="food__goal">
            <EnergyGoal
              fraction={Number(progress.total) / Number(progress.goal)}
              tone={setBy === 'trainer' ? 'exercise' : 'move'}
              figure={repeated ? null : formatEnergy(progress.total)}
              caption={
                <>
                  {setBy === 'trainer' ? <span>{t('food.goals.trainerLabel')}</span> : null}
                  {setBy === 'trainer' ? ' ' : null}
                  {t('food.progress.of', { goal: energyText(value, unit) })}
                </>
              }
            />
          </div>
        );
      })}
      <a className="link link--standalone" href={nav.href(nav.goals())}>
        {t('food.goals.link')}
      </a>
    </div>
  );
}
