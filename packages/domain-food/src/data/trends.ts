// The trend read (Task 132, PT-102): the day totals of the last 7, 30, 90 (Question 111) or 365 days (audit N57) from the series adapter
// (`food_daily_series`, C-FO-35), turned into the trend of one measure. The targets are the person's goals, which the
// caller has read; the goal of each day is resolved by its date. A failed read is returned as its typed error.
import type { Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { resolveGoal, type FoodGoal } from '../model/goals.ts';
import type { MacroKey } from '../model/totals.ts';
import { trendOf, type Trend, type TrendDay } from '../model/trends.ts';
import type { EnergyUnit } from '../model/types.ts';
import {
  enoughFoodData,
  foodSeriesReads,
  type FoodSeriesReads,
  type TrendRange,
  type SeriesDay,
  type SeriesReadError,
} from './series.ts';

/** What is followed: the energy in one unit (kcal and kJ are never converted, D-302) or one macro in grams. */
export type TrendMeasure = { energy: EnergyUnit } | { macro: MacroKey };

const GOAL_FIELD = { protein: 'proteinG', fat: 'fatG', carbohydrate: 'carbohydrateG' } as const;

/** The day's value of the measure, null when no entry of the day carries it. */
function valueOf(day: SeriesDay, measure: TrendMeasure): Decimal | null {
  if ('energy' in measure) {
    return day.totals.lines.find((l) => l.unit === measure.energy && l.entryCount > 0)?.totalUnrounded ?? null;
  }
  return day.macros.lines.find((l) => l.macro === measure.macro && l.entriesWithValue > 0)?.total ?? null;
}

function targetOf(goal: FoodGoal | null, measure: TrendMeasure): Decimal | null {
  if (goal === null) return null;
  if ('energy' in measure) return goal.energy.unit === measure.energy ? goal.energy.value : null;
  return goal[GOAL_FIELD[measure.macro]];
}

export type TrendRequest = {
  to: CivilDate;
  range: TrendRange;
  measure: TrendMeasure;
  goals: ReadonlyArray<FoodGoal>;
  /** Decimals of the averages. */
  places: number;
};

export async function readFoodTrend(
  request: TrendRequest,
  reads: Pick<FoodSeriesReads, 'getDailySeries'> = foodSeriesReads,
): Promise<Result<Trend, SeriesReadError>> {
  const { to, range, measure, goals, places } = request;
  const series = await reads.getDailySeries(addDays(to, 1 - range), to);
  if (!series.ok) return err(series.error);
  const days = series.value.flatMap((day): TrendDay[] => {
    const value = valueOf(day, measure);
    if (value === null) return [];
    const date = day.totals.journalDate;
    return [{ date, value, target: targetOf(resolveGoal({ goals, date }), measure) }];
  });
  return ok(trendOf(days, range, places));
}

type Points = Extract<Trend, { kind: 'trend' }>['points'];
export type TrendSummaryPoints = Points;
export type TrendSummary = { kcal: Trend; kJ: Trend; protein: Trend; loggedDays: number; enough: boolean };

/** One read of the range, turned into the trend of each measure (the trends screen of both apps). */
export async function readTrendSummary(
  reads: Pick<FoodSeriesReads, 'getDailySeries'>,
  to: CivilDate,
  range: TrendRange,
): Promise<Result<TrendSummary, SeriesReadError>> {
  const series = await reads.getDailySeries(addDays(to, 1 - range), to);
  if (!series.ok) return series;
  const once = { getDailySeries: async () => series };
  const trend = (measure: TrendMeasure, places: number) =>
    readFoodTrend({ to, range, measure, goals: [], places }, once);
  const [kcal, kJ, protein] = await Promise.all([
    trend({ energy: 'kcal' }, 0),
    trend({ energy: 'kJ' }, 0),
    trend({ macro: 'protein' }, 1),
  ]);
  if (!kcal.ok) return kcal;
  if (!kJ.ok) return kJ;
  if (!protein.ok) return protein;
  return ok({
    kcal: kcal.value,
    kJ: kJ.value,
    protein: protein.value,
    loggedDays: series.value.filter((day) => day.totals.lines.length > 0).length,
    enough: enoughFoodData(series.value, to),
  });
}
