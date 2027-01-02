// The Astăzi hero (ADR-062): what is left of the person's own energy goal today, in the goal's unit. Nothing is
// converted (D-302) and a day with no entry shows no number (AC-F017-05). Amounts only.
import { formatEnergy, goalProgress, resolveGoal, type DayTotals, type FoodGoal } from '@reps/domain-food';
import { compareDecimals, fromUnits, toScaled, type Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';

/** |a - b|, exact. */
function distance(a: Decimal, b: Decimal): Decimal {
  const [x, y] = [toScaled(a), toScaled(b)];
  const scale = Math.max(x.scale, y.scale);
  const units = x.units * 10n ** BigInt(scale - x.scale) - y.units * 10n ** BigInt(scale - y.scale);
  return fromUnits(units < 0n ? -units : units, scale);
}

export function energyLeft(input: { goals: ReadonlyArray<FoodGoal>; date: CivilDate; totals: DayTotals }) {
  const goal = resolveGoal({ goals: input.goals, date: input.date, setBy: 'client' });
  const progress = goal ? goalProgress({ goal, totals: input.totals }) : null;
  if (!progress) return null;
  return {
    unit: progress.unit,
    over: compareDecimals(progress.total, progress.goal) > 0,
    amount: formatEnergy(distance(progress.goal, progress.total)),
    logged: formatEnergy(progress.total),
    goal: formatEnergy(progress.goal),
    fraction: Number(progress.total) / Number(progress.goal),
  };
}
