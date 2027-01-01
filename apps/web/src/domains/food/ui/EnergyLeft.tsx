// The Astăzi hero (ADR-062): the energy left of the person's own goal as the large number, with the ring. Without an own
// goal, or before a first entry, it draws nothing and the totals below stand alone.
import { useEffect, useState, type ReactElement } from 'react';
import { energyLeft } from '@reps/app-core/food-energy-left';
import { formatPercent, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import type { DayTotals, FoodGoal } from '@reps/domain-food/model';
import { ProgressRing, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import type { FoodContext } from './shared.ts';
import './food.css';

export function EnergyLeft(props: FoodContext & { date: CivilDate; totals: DayTotals }): ReactElement | null {
  const { data, date, totals } = props;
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
  }, [data, attempt]);
  if (error) return <ReadError text={readFailureText(error)} onRetry={() => setAttempt((n) => n + 1)} />;
  const left = energyLeft({ goals, date, totals });
  if (!left) return null;
  const unit = t(`food.unit.${left.unit}`);
  return (
    <div className="food__hero">
      <p>
        <strong className="food__hero-number">{left.amount}</strong>{' '}
        {left.over ? t('food.hero.over', { unit }) : t('food.hero.left', { unit })}
      </p>
      <div className="food__hero-ring">
        <ProgressRing fraction={left.fraction} size={96} />
        <span className="food__meta">
          {t('food.hero.used', { percent: formatPercent(Math.round(left.fraction * 100)) })}
        </span>
      </div>
    </div>
  );
}
