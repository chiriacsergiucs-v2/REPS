// Tasks 152 and 134 (PF-019 nutrient analysis, PF-053 nutrition report): analyseNutrients, analyseDay and
// composeNutritionReport over the owner's day rows. Unknown stays null, never 0 (AC-F094-02, BR-012); totals are summed
// exactly and unrounded (T-055); kcal and kJ stay apart (T-064); an inverted range is a typed error (QG-15).
import { describe, expect, test } from 'vitest';
import { analyseDay, analyseNutrients, composeNutritionReport, type NutrientTotal } from '@reps/domain-food/model';
import type { DayMacros, DayNutrients, DayTotals } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';

const D = (v: string) => v as Decimal;
const day = (v: string) => v as CivilDate;

const nutrientDay = (date: string, lines: DayNutrients['lines']): DayNutrients => ({ journalDate: day(date), lines });
const fibre = (total: string, withValue: number, without = 0): DayNutrients['lines'][number] => ({
  nutrient: 'fibre',
  total: D(total),
  entriesWithValue: withValue,
  entriesWithout: without,
});
const sodium = (total: string, withValue: number, without = 0): DayNutrients['lines'][number] => ({
  nutrient: 'sodium',
  total: D(total),
  entriesWithValue: withValue,
  entriesWithout: without,
});

const byNutrient = (totals: NutrientTotal[], key: NutrientTotal['nutrient']) => totals.find((t) => t.nutrient === key);

describe('Task 152 analyseNutrients', () => {
  test('T-029 a nutrient no entry carries is null with no entries, never 0', () => {
    const result = analyseNutrients(
      [nutrientDay('2026-12-08', [fibre('3.5', 1)])],
      day('2026-12-08'),
      day('2026-12-08'),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toHaveLength(6);
    for (const key of ['sugars', 'salt', 'saturatedFat', 'cholesterol', 'sodium'] as const) {
      expect(byNutrient(result.value, key)).toEqual({
        nutrient: key,
        total: null,
        entriesWithValue: 0,
        incompleteCount: 0,
      });
    }
  });

  test('T-055 totals are summed exactly and left unrounded across days', () => {
    const days = [nutrientDay('2026-12-08', [fibre('11.55', 1)]), nutrientDay('2026-12-09', [fibre('11.55', 1)])];
    const result = analyseNutrients(days, day('2026-12-08'), day('2026-12-09'));
    expect(result.ok && byNutrient(result.value, 'fibre')).toEqual({
      nutrient: 'fibre',
      total: '23.1',
      entriesWithValue: 2,
      incompleteCount: 0,
    });
  });

  test('the incomplete count carries the entries without the nutrient, summed over the days', () => {
    const days = [nutrientDay('2026-12-08', [sodium('400', 2, 1)]), nutrientDay('2026-12-09', [sodium('150.5', 1, 3)])];
    const result = analyseNutrients(days, day('2026-12-08'), day('2026-12-09'));
    expect(result.ok && byNutrient(result.value, 'sodium')).toEqual({
      nutrient: 'sodium',
      total: '550.5',
      entriesWithValue: 3,
      incompleteCount: 4,
    });
  });

  test('a nutrient only missing in every entry has a null total and the incomplete count', () => {
    const result = analyseNutrients(
      [nutrientDay('2026-12-08', [fibre('0', 0, 2)])],
      day('2026-12-08'),
      day('2026-12-08'),
    );
    expect(result.ok && byNutrient(result.value, 'fibre')).toEqual({
      nutrient: 'fibre',
      total: null,
      entriesWithValue: 0,
      incompleteCount: 2,
    });
  });

  test('only days inside the range, both ends inclusive, are summed', () => {
    const days = [
      nutrientDay('2026-12-07', [fibre('100', 1)]),
      nutrientDay('2026-12-08', [fibre('1', 1)]),
      nutrientDay('2026-12-10', [fibre('2', 1)]),
      nutrientDay('2026-12-11', [fibre('100', 1)]),
    ];
    const result = analyseNutrients(days, day('2026-12-08'), day('2026-12-10'));
    expect(result.ok && byNutrient(result.value, 'fibre')?.total).toBe('3');
  });

  test('T-216 an inverted range is the typed invalid range inverted, nothing is swapped', () => {
    expect(analyseNutrients([], day('2026-12-10'), day('2026-12-08'))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'range', code: 'inverted' },
    });
  });

  test('a one-day range is valid and an empty day list gives six unknown totals', () => {
    const result = analyseNutrients([], day('2026-12-08'), day('2026-12-08'));
    expect(result.ok && result.value.every((t) => t.total === null)).toBe(true);
  });

  test('analyseDay totals one day and ignores the lines of no known nutrient', () => {
    const totals = analyseDay(nutrientDay('2026-12-08', [fibre('2.5', 1, 1), sodium('300', 1)]));
    expect(byNutrient(totals, 'fibre')).toEqual({
      nutrient: 'fibre',
      total: '2.5',
      entriesWithValue: 1,
      incompleteCount: 1,
    });
    expect(byNutrient(totals, 'sodium')?.total).toBe('300');
    expect(byNutrient(totals, 'salt')?.total).toBeNull();
  });
});

describe('Task 134 composeNutritionReport', () => {
  const totals = (date: string, lines: DayTotals['lines']): DayTotals => ({ journalDate: day(date), lines });
  const macros = (date: string, lines: DayMacros['lines']): DayMacros => ({ journalDate: day(date), lines });
  const input = (over: Partial<Parameters<typeof composeNutritionReport>[0]> = {}) => ({
    from: day('2026-12-08'),
    to: day('2026-12-10'),
    totals: [] as DayTotals[],
    macros: [] as DayMacros[],
    nutrients: [] as DayNutrients[],
    ...over,
  });

  test('T-058 only days inside the civil range appear, in date order, and days with no entries are left out', () => {
    const result = composeNutritionReport(
      input({
        totals: [
          totals('2026-12-07', [{ unit: 'kcal', totalUnrounded: D('999'), entryCount: 1 }]),
          totals('2026-12-10', [{ unit: 'kcal', totalUnrounded: D('300'), entryCount: 1 }]),
          totals('2026-12-08', [{ unit: 'kcal', totalUnrounded: D('200'), entryCount: 1 }]),
          totals('2026-12-09', []),
          totals('2026-12-11', [{ unit: 'kcal', totalUnrounded: D('999'), entryCount: 1 }]),
        ],
      }),
    );
    expect(result.ok && result.value.kind === 'report' && result.value.days.map((d) => d.journalDate)).toEqual([
      '2026-12-08',
      '2026-12-10',
    ]);
  });

  test('a day carried only by the macro or the nutrient rows still appears', () => {
    const result = composeNutritionReport(
      input({
        macros: [macros('2026-12-08', [{ macro: 'protein', total: D('20'), entriesWithValue: 1, entriesWithout: 0 }])],
        nutrients: [nutrientDay('2026-12-09', [fibre('3', 1)])],
      }),
    );
    expect(result.ok && result.value.kind === 'report' && result.value.days.map((d) => d.journalDate)).toEqual([
      '2026-12-08',
      '2026-12-09',
    ]);
  });

  test('T-062 a range with no entries is the typed empty value with the range, not a zero report', () => {
    expect(composeNutritionReport(input({ totals: [totals('2026-12-08', [])] }))).toEqual({
      ok: true,
      value: { kind: 'empty', from: '2026-12-08', to: '2026-12-10' },
    });
    expect(
      composeNutritionReport(
        input({ totals: [totals('2026-12-01', [{ unit: 'kcal', totalUnrounded: D('5'), entryCount: 1 }])] }),
      ),
    ).toEqual({ ok: true, value: { kind: 'empty', from: '2026-12-08', to: '2026-12-10' } });
  });

  test('T-064 kcal and kJ stay apart on a day, one line per unit, never combined', () => {
    const result = composeNutritionReport(
      input({
        totals: [
          totals('2026-12-08', [
            { unit: 'kcal', totalUnrounded: D('11.55'), entryCount: 1 },
            { unit: 'kJ', totalUnrounded: D('500'), entryCount: 2 },
          ]),
        ],
      }),
    );
    expect(result.ok && result.value.kind === 'report' && result.value.days[0]?.energy).toEqual([
      { unit: 'kcal', totalUnrounded: '11.55', entryCount: 1 },
      { unit: 'kJ', totalUnrounded: '500', entryCount: 2 },
    ]);
  });

  test('two lines of the same unit on a day are added exactly, never rounded', () => {
    const result = composeNutritionReport(
      input({
        totals: [
          totals('2026-12-08', [
            { unit: 'kcal', totalUnrounded: D('11.55'), entryCount: 1 },
            { unit: 'kcal', totalUnrounded: D('11.55'), entryCount: 1 },
          ]),
        ],
      }),
    );
    expect(result.ok && result.value.kind === 'report' && result.value.days[0]?.energy).toEqual([
      { unit: 'kcal', totalUnrounded: '23.1', entryCount: 2 },
    ]);
  });

  test('unknown macros stay null and a macro with no row is left out, never 0', () => {
    const result = composeNutritionReport(
      input({
        totals: [totals('2026-12-08', [{ unit: 'kcal', totalUnrounded: D('100'), entryCount: 2 }])],
        macros: [
          macros('2026-12-08', [
            { macro: 'protein', total: D('0'), entriesWithValue: 0, entriesWithout: 2 },
            { macro: 'fat', total: D('9.5'), entriesWithValue: 1, entriesWithout: 1 },
            { macro: 'carbohydrate', total: D('0'), entriesWithValue: 0, entriesWithout: 0 },
          ]),
        ],
      }),
    );
    expect(result.ok && result.value.kind === 'report' && result.value.days[0]?.macros).toEqual([
      { macro: 'protein', total: null, entriesWithout: 2 },
      { macro: 'fat', total: '9.5', entriesWithout: 1 },
    ]);
  });

  test('unknown nutrients stay null over the range and a known one is summed', () => {
    const result = composeNutritionReport(
      input({
        totals: [totals('2026-12-08', [{ unit: 'kcal', totalUnrounded: D('100'), entryCount: 1 }])],
        nutrients: [nutrientDay('2026-12-08', [fibre('2', 1)]), nutrientDay('2026-12-09', [fibre('1.5', 1, 1)])],
      }),
    );
    expect(result.ok && result.value.kind === 'report').toBe(true);
    if (!result.ok || result.value.kind !== 'report') return;
    expect(byNutrient(result.value.nutrients, 'fibre')).toEqual({
      nutrient: 'fibre',
      total: '3.5',
      entriesWithValue: 2,
      incompleteCount: 1,
    });
    expect(byNutrient(result.value.nutrients, 'salt')?.total).toBeNull();
  });

  test('T-216 an inverted range is a typed invalid range inverted', () => {
    expect(composeNutritionReport(input({ from: day('2026-12-10'), to: day('2026-12-08') }))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'range', code: 'inverted' },
    });
  });

  test('the report carries its range and a one-day range is valid', () => {
    const result = composeNutritionReport(
      input({
        from: day('2026-12-08'),
        to: day('2026-12-08'),
        totals: [totals('2026-12-08', [{ unit: 'kcal', totalUnrounded: D('1'), entryCount: 1 }])],
      }),
    );
    expect(result.ok && result.value).toMatchObject({ kind: 'report', from: '2026-12-08', to: '2026-12-08' });
  });
});
