// food range reads (Task 135 report, Task 218 history; over Task 131 `food_daily_series`, C-FO-35): per journal date in
// a civil range, the energy totals per unit and the macro totals as the database computed them (owner-only, unrounded
// decimal text, a macro no entry carries is null, never 0), and the nutrient rows of the range from the owner-only view
// `food_day_nutrients`. The device recomputes nothing (Task 218 AC 2). Kept apart from `FoodData` so the day screens and
// their fakes are unchanged; the screens take it as a prop. An inverted range is a typed error from the function.
import { callFunction, query } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid, Transport, Unauthenticated } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { DayNutrientLine, DayNutrients, NutrientKey } from '../model/nutrients.ts';
import type { DayMacroLine, DayMacros, MacroKey } from '../model/totals.ts';
import type { DayTotals, EnergyUnit } from '../model/types.ts';

export type SeriesReadError = Unauthenticated | Transport | Invalid<'range'>;
/** One journal date of the series. */
export type SeriesDay = { totals: DayTotals; macros: DayMacros };

export interface FoodSeriesReads {
  /** Days with entries between two civil dates, inclusive, oldest first; a day with none has no element. */
  getDailySeries(from: CivilDate, to: CivilDate): Promise<Result<SeriesDay[], SeriesReadError>>;
  /** The nutrient rows of the same range, one `DayNutrients` per date that has rows. */
  getNutrientSeries(from: CivilDate, to: CivilDate): Promise<Result<DayNutrients[], Unauthenticated | Transport>>;
}

type RawDay = {
  journalDate: CivilDate;
  energy: { energyUnit: EnergyUnit; totalUnrounded: string; entryCount: number }[] | null;
  macros: { macro: MacroKey; totalUnrounded: string | null; entriesWithValue: number; entriesWithout: number }[] | null;
};
type NutrientRow = {
  journalDate: CivilDate;
  nutrient: NutrientKey;
  total: string;
  entriesWithValue: number;
  entriesWithout: number;
};

function canonical(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

export const foodSeriesReads: FoodSeriesReads = {
  async getDailySeries(from, to) {
    const outcome = await callFunction('food_daily_series', { p_from: from, p_to: to });
    if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
    if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
    const body = outcome.body as
      { ok: true; value: { days: RawDay[] } } | { ok: false; error: { kind: string; field?: string } };
    if (!body.ok) {
      return err(
        body.error.kind === 'invalid'
          ? { kind: 'invalid', field: 'range', code: 'inverted' }
          : { kind: 'unauthenticated' },
      );
    }
    return ok(
      body.value.days.map((day) => ({
        totals: {
          journalDate: day.journalDate,
          lines: (day.energy ?? []).map((l) => ({
            unit: l.energyUnit,
            totalUnrounded: canonical(l.totalUnrounded),
            entryCount: Number(l.entryCount),
          })),
        },
        macros: {
          journalDate: day.journalDate,
          lines: (day.macros ?? []).map((m): DayMacroLine => ({
            macro: m.macro,
            total: canonical(m.totalUnrounded ?? '0'),
            entriesWithValue: Number(m.entriesWithValue),
            entriesWithout: Number(m.entriesWithout),
          })),
        },
      })),
    );
  },
  async getNutrientSeries(from, to) {
    const rows = await query<NutrientRow>(
      'food_day_nutrients',
      'journalDate:journal_date,nutrient,total:total_unrounded::text,entriesWithValue:entries_with_value,entriesWithout:entries_without',
      {},
      { column: 'journal_date', from, to },
    );
    if (!rows.ok)
      return err(
        rows.error.kind === 'sql_error'
          ? { kind: 'unauthenticated' }
          : rows.error.kind === 'truncated'
            ? { kind: 'unconfirmed' }
            : rows.error,
      );
    const byDate = new Map<CivilDate, DayNutrientLine[]>();
    for (const row of rows.value) {
      if (row.journalDate < from || row.journalDate > to) continue;
      const lines = byDate.get(row.journalDate) ?? [];
      lines.push({
        nutrient: row.nutrient,
        total: canonical(row.total),
        entriesWithValue: Number(row.entriesWithValue),
        entriesWithout: Number(row.entriesWithout),
      });
      byDate.set(row.journalDate, lines);
    }
    return ok(
      [...byDate.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([journalDate, lines]) => ({ journalDate, lines })),
    );
  },
};
