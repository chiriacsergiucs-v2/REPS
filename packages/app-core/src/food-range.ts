// The from/to range of the food analysis and the nutrition report: its views, its problems and how a read becomes a view,
// once for the web and the Expo app (ADR-041).
import {
  dailyEnergyAverages,
  dailyMacroAverages,
  formatAmount,
  formatEnergy,
  macroPeriodTotals,
  type NutritionReport,
} from '@reps/domain-food';
import { formatCivilDate, plural, t, type MessageKey } from '@reps/i18n';
import type { Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';

export type RangeProblem = 'invalid' | 'missing' | 'failed' | 'truncated';

export type RangeView<Out> =
  | { phase: 'idle'; problem?: RangeProblem }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'ready'; from: CivilDate; to: CivilDate; value: Out };

/** What a screen makes of the rows it read: nothing to show, an invalid range, or the result. */
export type RangeComposed<Out> = { kind: 'invalid' } | { kind: 'empty' } | { kind: 'ready'; value: Out };

export const RANGE_PROBLEM_KEY = {
  invalid: 'food.report.rangeInvalid',
  missing: 'food.report.rangeMissing',
  failed: 'food.report.loadFailed',
  truncated: 'state.truncatedPeriod',
} as const satisfies Record<RangeProblem, MessageKey>;

export const rangeText = (a: CivilDate, b: CivilDate): string =>
  t('food.report.range', { from: formatCivilDate(a, 'short'), to: formatCivilDate(b, 'short') });

/** Reads a checked range and gives the view of the answer. */
export async function readRange<Rows, Out>(
  from: CivilDate,
  to: CivilDate,
  options: {
    load: (from: CivilDate, to: CivilDate) => Promise<Result<Rows, { kind: string }>>;
    compose: (rows: Rows, from: CivilDate, to: CivilDate) => RangeComposed<Out>;
  },
): Promise<RangeView<Out>> {
  const rows = await options.load(from, to);
  if (!rows.ok) return { phase: 'idle', problem: rows.error.kind === 'truncated' ? 'truncated' : 'failed' };
  const composed = options.compose(rows.value, from, to);
  if (composed.kind === 'invalid') return { phase: 'idle', problem: 'invalid' };
  return composed.kind === 'empty' ? { phase: 'empty', from, to } : { phase: 'ready', from, to, value: composed.value };
}

export const dayCountText = (n: number): string =>
  plural(n, {
    one: t('food.report.dayCount.one'),
    few: t('food.report.dayCount.few', { n: String(n) }),
    other: t('food.report.dayCount.other', { n: String(n) }),
  });

const PERIOD_MACRO = {
  protein: 'food.report.period.protein',
  fat: 'food.report.period.fat',
  carbohydrate: 'food.report.period.carbohydrate',
} as const satisfies Record<string, MessageKey>;

/** The energy mean and macro totals of a report's period; a macro with no value at all has no line (the table says it). */
export function periodLines(report: NutritionReport): { label: string; value: string }[] {
  const energy = dailyEnergyAverages(report.days)
    .map((line) =>
      t('food.report.period.perDay', {
        value: formatEnergy(line.average),
        unit: t(line.unit === 'kcal' ? 'food.unit.kcal' : 'food.unit.kJ'),
      }),
    )
    .join(' · ');
  const totals = macroPeriodTotals(report.days);
  const averages = dailyMacroAverages(report.days);
  const macros = (['protein', 'fat', 'carbohydrate'] as const).flatMap((macro) => {
    const sum = totals[macro];
    const mean = averages[macro];
    if (!sum || mean === null) return [];
    const value = t('food.report.period.macro', { total: formatAmount(sum.total), average: formatAmount(mean) });
    return [{ label: t(PERIOD_MACRO[macro]), value: sum.incomplete ? t('food.report.incomplete', { value }) : value }];
  });
  return [...(energy ? [{ label: t('food.report.period.energy'), value: energy }] : []), ...macros];
}
