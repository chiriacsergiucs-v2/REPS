// Goal progress of SCR-011 (F-093; screens.md › SCR-011; D-482): the day's logged energy against the person's own goal
// and, labelled, against a goal a trainer set. A day with no entry in the goal's unit shows no line: nothing is
// converted (D-302). The link opens SCR-056. Passed to the day as a slot only when F-093 is enabled (ADR-015).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { ProgressRing } from '../../../ui-kit/index.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { formatEnergy, goalProgress, resolveGoal, type DayTotals, type FoodGoal } from '../model/index.ts';
import { energyText, type FoodContext } from './shared.ts';

export function GoalProgress(
  props: FoodContext & { date: CivilDate; totals: DayTotals | null; reloadKey: number },
): ReactElement {
  const { data, nav, date, totals, reloadKey } = props;
  const [goals, setGoals] = useState<FoodGoal[]>([]);
  useEffect(() => {
    let live = true;
    void data.getGoals().then((result) => {
      if (live && result.ok) setGoals(result.value);
    });
    return () => {
      live = false;
    };
  }, [data, reloadKey]);
  const lines = (['client', 'trainer'] as const).flatMap((setBy) => {
    const goal = resolveGoal({ goals, date, setBy });
    const progress = goal && totals ? goalProgress({ goal, totals }) : null;
    return goal && progress ? [{ setBy, goal, progress }] : [];
  });
  return (
    <div>
      {lines.map(({ setBy, goal, progress }) => (
        <div key={setBy} className="food__goal">
          <ProgressRing
            fraction={Number(progress.total) / Number(progress.goal)}
            tone={setBy === 'trainer' ? 'exercise' : 'move'}
          />
          <p className="food__totals">
            {setBy === 'trainer' ? <span>{t('food.goals.trainerLabel')}</span> : null}
            {setBy === 'trainer' ? ' ' : null}
            <span>{t('food.progress.goalLead')}</span>{' '}
            <span className="food__figure">{formatEnergy(progress.total)}</span>{' '}
            <span>{t('food.progress.goalOf', { goal: energyText(goal.energy.value, goal.energy.unit) })}</span>
          </p>
        </div>
      ))}
      <a className="link link--standalone" href={nav.href(nav.goals())}>
        {t('food.goals.link')}
      </a>
    </div>
  );
}
