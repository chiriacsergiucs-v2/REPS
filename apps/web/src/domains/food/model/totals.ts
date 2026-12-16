// Day macro totals (Task 77, PT-002; F-017 Food journal day view and daily totals; contracts.md §2.4 C-FO-32 DayMacros).
// The owner-only view `food_day_macro_totals` (Task 76) sums value x portion per basis over the entries that entered a
// macro and counts the entries without it. This pure helper turns those rows into the summary lines: a fixed order,
// nothing for a day with no entries, an unknown total when no entry carries the macro, and the incomplete state when
// some entries lack it. A missing value is never read as 0 (AC-F094-02 reading, BR-012); nothing is clamped (QG-15).
import type { Decimal } from '../../../shared/decimal.ts';
import type { CivilDate } from '../../../shared/time.ts';

export const MACRO_KEYS = ['carbohydrate', 'protein', 'fat'] as const;
export type MacroKey = (typeof MACRO_KEYS)[number];

export type DayMacroLine = {
  macro: MacroKey;
  total: Decimal;
  entriesWithValue: number;
  entriesWithout: number;
};
/** C-FO-32 DayMacros. */
export type DayMacros = { journalDate: CivilDate; lines: DayMacroLine[] };

/** One summary line: `total` is null when no entry of the day carries the macro (unknown, never 0). */
export type MacroSummaryLine = {
  macro: MacroKey;
  total: Decimal | null;
  /** Entries of the day without this macro; above 0 means the total is incomplete. */
  entriesWithout: number;
};

/** The macro lines of a day, in MACRO_KEYS order; empty for a day with no entries (AC-F017-05). */
export function macroSummary(day: DayMacros): MacroSummaryLine[] {
  const lines: MacroSummaryLine[] = [];
  for (const macro of MACRO_KEYS) {
    const row = day.lines.find((line) => line.macro === macro);
    if (!row || row.entriesWithValue + row.entriesWithout === 0) continue;
    lines.push({
      macro,
      total: row.entriesWithValue > 0 ? row.total : null,
      entriesWithout: row.entriesWithout,
    });
  }
  return lines;
}
