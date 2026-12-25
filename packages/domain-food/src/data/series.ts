// food range reads (Task 135 report, Task 218 history; over Task 131 `food_daily_series`, C-FO-35): per journal date in
// a civil range, the energy totals per unit and the macro totals as the database computed them (owner-only, unrounded
// decimal text; a macro no entry carries comes as null, is held here as '0' with `entriesWithValue` 0, and
// `macroSummary` reads that as unknown, never 0), and the nutrient rows of the range from the owner-only view
// `food_day_nutrients`. The device recomputes nothing (Task 218 AC 2). Kept apart from `FoodData` so the day screens and
// their fakes are unchanged; the screens take it as a prop. An inverted range is a typed error from the function.
import { callFunction, MAX_ROWS, query, readError, type Truncated } from '@reps/backend';
import { canonicalDecimal as canonical } from '@reps/shared/decimal';
import type { Invalid, Transport, Unauthenticated } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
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
  getNutrientSeries(
    from: CivilDate,
    to: CivilDate,
  ): Promise<Result<DayNutrients[], Unauthenticated | Transport | Truncated>>;
}

/** The ranges of the history screen (SCR-065, Question 111), in days. */
export const HISTORY_RANGES = [7, 30, 90] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number];
/** The ranges of the trends screen (SCR-098): those of the history, and one year (audit N57, drawing UI-174). */
export const TREND_RANGES = [...HISTORY_RANGES, 365] as const;
export type TrendRange = (typeof TREND_RANGES)[number];

/** Food is logged on at least 5 of the last 7 days of the window (Question 111); fewer is "not enough data". */
export const MIN_LOGGED_DAYS = 5;
export function enoughFoodData(days: ReadonlyArray<SeriesDay>, to: CivilDate): boolean {
  const first = addDays(to, -6);
  const logged = new Set(days.filter((d) => d.totals.lines.length > 0).map((d) => d.totals.journalDate));
  let count = 0;
  for (let i = 0; i < 7; i += 1) if (logged.has(addDays(first, i))) count += 1;
  return count >= MIN_LOGGED_DAYS;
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

/** `food_day_nutrients` has one row per date and nutrient; a window of this many days stays under the row cap. */
const NUTRIENT_ROWS_PER_DAY = 6;
const NUTRIENT_WINDOW_DAYS = Math.floor((MAX_ROWS - 1) / NUTRIENT_ROWS_PER_DAY);

export const foodSeriesReads: FoodSeriesReads = {
  async getDailySeries(from, to) {
    const outcome = await callFunction('food_daily_series', { p_from: from, p_to: to });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as
      { ok: true; value: { days: RawDay[] } } | { ok: false; error: { kind: string; code?: string } };
    if (!body.ok) {
      return err(
        body.error.kind === 'invalid'
          ? { kind: 'invalid', field: 'range', code: body.error.code === 'from_after_to' ? 'inverted' : 'required' }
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
    const read: NutrientRow[] = [];
    for (let start = from; start <= to; start = addDays(start, NUTRIENT_WINDOW_DAYS)) {
      const last = addDays(start, NUTRIENT_WINDOW_DAYS - 1);
      const rows = await query<NutrientRow>(
        'food_day_nutrients',
        'journalDate:journal_date,nutrient,total:total_unrounded::text,entriesWithValue:entries_with_value,entriesWithout:entries_without',
        {},
        { column: 'journal_date', from: start, to: last < to ? last : to },
      );
      if (!rows.ok) return err(readError(rows.error));
      read.push(...rows.value);
    }
    const byDate = new Map<CivilDate, DayNutrientLine[]>();
    for (const row of read) {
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
