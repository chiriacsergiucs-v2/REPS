// The reads and view values of the food widgets of the client home (F-098), once for the web and the Expo app (ADR-041).
import {
  formatEnergy,
  goalProgress,
  MACRO_KEYS,
  macroSummary,
  resolveGoal,
  type DayMacros,
  type DayTotals,
  type EnergyUnit,
  type FoodData,
  type FoodGoal,
  type MacroKey,
  type SeriesDay,
} from '@reps/domain-food';
import { formatCivilDate, formatDecimal } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';

export type GoalsSummaryRead = { goals: FoodGoal[]; totals: DayTotals; macros: DayMacros };

/** The goals, the day's totals and its macros; the first failed read is the answer. */
export async function readGoalsSummary(
  data: Pick<FoodData, 'getGoals' | 'getFoodDay' | 'getDayMacros'>,
  query: { date: CivilDate; accountId: AccountId },
) {
  const [goals, day, macros] = await Promise.all([data.getGoals(), data.getFoodDay(query), data.getDayMacros(query)]);
  if (!goals.ok) return err(goals.error);
  if (!day.ok) return err(day.error);
  if (!macros.ok) return err(macros.error);
  const value: GoalsSummaryRead = { goals: goals.value, totals: day.value.totals, macros: macros.value };
  return ok(value);
}

export type GoalsSummaryView = {
  /** Null without an own goal for the day; `fraction` is null without entries in the goal's unit. */
  energy: { fraction: number | null; figure: string; caption: string } | null;
  macros: { macro: MacroKey; label: string; valueText: string; fraction: number; hasTarget: boolean }[];
};

/** F-093: the day's energy and the three macros against the person's own goal. */
export function goalsSummaryView({ goals, totals, macros }: GoalsSummaryRead, date: CivilDate): GoalsSummaryView {
  const goal = resolveGoal({ goals, date, setBy: 'client' });
  const progress = goal ? goalProgress({ goal, totals }) : null;
  const lines = macroSummary(macros);
  return {
    energy: goal
      ? {
          fraction: progress ? Number(progress.total) / Number(progress.goal) : null,
          figure: progress ? formatEnergy(progress.total) : tWidgets('widgets.goals.nothing'),
          caption: tWidgets('widgets.goals.of', { goal: formatDecimal(goal.energy.value), unit: goal.energy.unit }),
        }
      : null,
    macros: MACRO_KEYS.map((macro) => {
      const total = lines.find((line) => line.macro === macro)?.total ?? null;
      const target = macro === 'protein' ? goal?.proteinG : macro === 'fat' ? goal?.fatG : goal?.carbohydrateG;
      const eaten = total === null ? tWidgets('widgets.goals.unknown') : `${formatDecimal(total)} g`;
      return {
        macro,
        label: tWidgets(`widgets.macro.${macro}`),
        valueText: target ? `${eaten} / ${formatDecimal(target)} g` : eaten,
        fraction: target && total !== null ? Number(total) / Number(target) : 0,
        hasTarget: Boolean(target),
      };
    }),
  };
}

export type EnergySeries = { unit: EnergyUnit; points: { label: string; date: CivilDate; total: Decimal }[] };

/** F-017: one series per energy unit logged in the days; kcal and kJ stay apart (D-302), a day without one is a gap. */
export const energySeries = (days: readonly SeriesDay[]): EnergySeries[] =>
  (['kcal', 'kJ'] as const).flatMap((unit) => {
    const points = days.flatMap((d) => {
      const line = d.totals.lines.find((l) => l.unit === unit);
      const date = d.totals.journalDate;
      return line ? [{ label: formatCivilDate(date, 'dayMonth'), date, total: line.totalUnrounded }] : [];
    });
    return points.length > 0 ? [{ unit, points }] : [];
  });
