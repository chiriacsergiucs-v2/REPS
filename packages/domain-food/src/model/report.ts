// Nutrition report (Task 134, PT-104; PF-053 Nutrition report for a date range): composed on the device from the owner's
// day and macro rows for a chosen range. Only the signed-in owner's rows are ever passed in: the views behind
// `getDayTotals`, `getDayMacros` and `getDayNutrients` filter on the caller (BR-025). The range is bounded by civil
// journal dates, an inverted range is a typed error and a range with no entries is the typed value `{ kind: 'empty' }`.
// A macro or nutrient no entry carries is `unknown`, never 0 (AC-F094-02, BR-012); kcal and kJ stay separate (BR-003).
// Out: no workouts, weight or measurements, no PDF library, no server function, no table, no trainer access. What the
// file may contain is the owner's export-rights decision (legal item 31, OPEN-314). Pure: imports only the kernel (EN-4).
import { addDecimals, divideRounded, type Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { analyseNutrients, type NutrientTotal } from './analysis.ts';
import { MACRO_KEYS, type DayMacros, type MacroKey } from './totals.ts';
import type { DayNutrients } from './nutrients.ts';
import type { DayTotals, EnergyUnit } from './types.ts';

export type ReportError = { kind: 'invalid'; field: 'range'; code: 'inverted' };

/** One day of the report; `energy` has one line per unit the day has entries in (kcal and kJ are never combined). */
export type ReportDay = {
  journalDate: CivilDate;
  energy: { unit: EnergyUnit; totalUnrounded: Decimal; entryCount: number }[];
  macros: { macro: MacroKey; total: Decimal | null; entriesWithout: number }[];
};

export type NutritionReport = {
  kind: 'report';
  from: CivilDate;
  to: CivilDate;
  days: ReportDay[];
  /** Nutrients over the whole range, unknown where no entry carries them. */
  nutrients: NutrientTotal[];
};

export type NutritionReportResult = NutritionReport | { kind: 'empty'; from: CivilDate; to: CivilDate };

export type ReportInput = {
  from: CivilDate;
  to: CivilDate;
  totals: readonly DayTotals[];
  macros: readonly DayMacros[];
  nutrients: readonly DayNutrients[];
};

/** Composes the report for from..to (inclusive); days outside the range and days with no entries are left out. */
export function composeNutritionReport(input: ReportInput): Result<NutritionReportResult, ReportError> {
  const { from, to } = input;
  if (from > to) return err({ kind: 'invalid', field: 'range', code: 'inverted' });
  const inRange = (d: CivilDate) => d >= from && d <= to;

  const dates = new Set<CivilDate>();
  for (const day of input.totals) if (inRange(day.journalDate) && day.lines.length > 0) dates.add(day.journalDate);
  for (const day of input.macros) if (inRange(day.journalDate) && day.lines.length > 0) dates.add(day.journalDate);
  for (const day of input.nutrients) if (inRange(day.journalDate) && day.lines.length > 0) dates.add(day.journalDate);
  if (dates.size === 0) return ok({ kind: 'empty', from, to });

  const days: ReportDay[] = [...dates].sort().map((journalDate) => {
    const totals = input.totals.find((d) => d.journalDate === journalDate);
    const macros = input.macros.find((d) => d.journalDate === journalDate);
    const energy: ReportDay['energy'] = [];
    for (const line of totals?.lines ?? []) {
      const existing = energy.find((e) => e.unit === line.unit);
      if (existing) {
        existing.totalUnrounded = addDecimals(existing.totalUnrounded, line.totalUnrounded);
        existing.entryCount += line.entryCount;
      } else energy.push({ ...line });
    }
    const macroLines: ReportDay['macros'] = [];
    for (const macro of MACRO_KEYS) {
      const row = macros?.lines.find((l) => l.macro === macro);
      if (!row || row.entriesWithValue + row.entriesWithout === 0) continue;
      macroLines.push({
        macro,
        total: row.entriesWithValue > 0 ? row.total : null,
        entriesWithout: row.entriesWithout,
      });
    }
    return { journalDate, energy, macros: macroLines };
  });

  const nutrients = analyseNutrients(input.nutrients, from, to);
  return ok({ kind: 'report', from, to, days, nutrients: nutrients.ok ? nutrients.value : [] });
}

/** The mean energy of a day in each unit, over the days that have entries in that unit; kcal and kJ stay apart. */
export function dailyEnergyAverages(days: readonly ReportDay[]): { unit: EnergyUnit; average: Decimal }[] {
  const sums = new Map<EnergyUnit, Decimal[]>();
  for (const line of days.flatMap((day) => day.energy))
    sums.set(line.unit, [...(sums.get(line.unit) ?? []), line.totalUnrounded]);
  return [...sums].map(([unit, values]) => ({
    unit,
    average: divideRounded(values.reduce(addDecimals), String(values.length) as Decimal, 0),
  }));
}

/** The sum of each macro's known values over the range; null where no day has one, `incomplete` where a day lacks some. */
export function macroPeriodTotals(
  days: readonly ReportDay[],
): Record<MacroKey, { total: Decimal; incomplete: boolean } | null> {
  const out = {} as Record<MacroKey, { total: Decimal; incomplete: boolean } | null>;
  for (const macro of MACRO_KEYS) {
    const lines = days.map((day) => day.macros.find((m) => m.macro === macro));
    const values = lines.flatMap((line) => line?.total ?? []);
    out[macro] = values.length
      ? {
          total: values.reduce(addDecimals),
          incomplete: lines.some((line) => !line || line.total === null || line.entriesWithout > 0),
        }
      : null;
  }
  return out;
}

/** The mean of each macro over the days that have a value for it (1 decimal); null where no day has one. */
export function dailyMacroAverages(days: readonly ReportDay[]): Record<MacroKey, Decimal | null> {
  const out = {} as Record<MacroKey, Decimal | null>;
  for (const macro of MACRO_KEYS) {
    const values = days.flatMap((day) => day.macros.find((m) => m.macro === macro)?.total ?? []);
    out[macro] = values.length ? divideRounded(values.reduce(addDecimals), String(values.length) as Decimal, 1) : null;
  }
  return out;
}
