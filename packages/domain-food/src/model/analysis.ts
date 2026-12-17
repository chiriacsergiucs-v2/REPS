// Nutrient analysis (Task 152, PT-213; PF-019 Nutrient analysis): totals each nutrient for a day or a range from the rows
// of the owner-only view `food_day_nutrients` (read through `getDayNutrients`, C-FO-26). A nutrient no entry carries is
// unknown (null), never 0 (AC-F094-02, BR-012); totals are summed exactly and unrounded, and the caller rounds once for
// display; the count of entries without the nutrient is carried with each total (the incomplete count). An inverted
// range is a typed error (QG-15). Out: no screen and no comparison to a reference intake (Question 99 names the source,
// EFSA values by age and sex; no figure is entered in the repository). Pure: imports only the kernel (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { addDecimals } from './energy.ts';
import { NUTRIENT_KEYS, type DayNutrients, type NutrientKey } from './nutrients.ts';

export type NutrientTotal = {
  nutrient: NutrientKey;
  /** Exact sum over the days; null when no entry in the range carries the nutrient (unknown, never 0). */
  total: Decimal | null;
  entriesWithValue: number;
  /** Entries without the nutrient; above 0 means the total is incomplete. */
  incompleteCount: number;
};

export type AnalysisError = { kind: 'invalid'; field: 'range'; code: 'inverted' };

/** One total per nutrient in NUTRIENT_KEYS order, over the days whose journal date lies in from..to (inclusive). */
export function analyseNutrients(
  days: readonly DayNutrients[],
  from: CivilDate,
  to: CivilDate,
): Result<NutrientTotal[], AnalysisError> {
  if (from > to) return err({ kind: 'invalid', field: 'range', code: 'inverted' });
  const totals = NUTRIENT_KEYS.map((nutrient): NutrientTotal => ({
    nutrient,
    total: null,
    entriesWithValue: 0,
    incompleteCount: 0,
  }));
  for (const day of days) {
    if (day.journalDate < from || day.journalDate > to) continue;
    for (const line of day.lines) {
      const target = totals.find((t) => t.nutrient === line.nutrient);
      if (!target) continue;
      target.incompleteCount += line.entriesWithout;
      if (line.entriesWithValue > 0) {
        target.entriesWithValue += line.entriesWithValue;
        target.total = target.total === null ? line.total : addDecimals(target.total, line.total);
      }
    }
  }
  return ok(totals);
}

/** The totals of one day: the range from the day to itself. */
export function analyseDay(day: DayNutrients): NutrientTotal[] {
  const result = analyseNutrients([day], day.journalDate, day.journalDate);
  return result.ok ? result.value : [];
}
