// Tasks 77 and 81 (C-FO-32, C-FO-33): macroSummary and macroBreakdown, pure; MACRO_ENERGY_FACTORS (D-512) as the
// default factors. Exact decimals, half away from zero, never 0 for an unknown value, never forced to 100.
import { describe, expect, test } from 'vitest';
import {
  MACRO_ENERGY_FACTORS,
  macroBreakdown,
  macroSummary,
  type DayMacroLine,
  type DayMacros,
  type DayTotals,
  type EnergyFactors,
} from '../../../apps/web/src/domains/food/model/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const DAY = '2026-12-08' as CivilDate;
const D = (v: string) => v as Decimal;
const line = (macro: DayMacroLine['macro'], total: string, withValue: number, without = 0): DayMacroLine => ({
  macro,
  total: D(total),
  entriesWithValue: withValue,
  entriesWithout: without,
});
const macros = (...lines: DayMacroLine[]): DayMacros => ({ journalDate: DAY, lines });
const kcal = (total = '170', count = 1): DayTotals => ({
  journalDate: DAY,
  lines: [{ unit: 'kcal', totalUnrounded: D(total), entryCount: count }],
});

describe('Task 77 macroSummary', () => {
  test('lines come in the order carbohydrate, protein, fat whatever the row order', () => {
    const day = macros(line('fat', '3', 1), line('carbohydrate', '10', 1), line('protein', '5', 1));
    expect(macroSummary(day).map((l) => l.macro)).toEqual(['carbohydrate', 'protein', 'fat']);
  });

  test('a day with no entries has no line', () => {
    expect(macroSummary(macros())).toEqual([]);
    expect(macroSummary(macros(line('fat', '0', 0, 0)))).toEqual([]);
  });

  test('total is null (unknown, never 0) when no entry carries the macro; entriesWithout is kept', () => {
    const lines = macroSummary(macros(line('carbohydrate', '0', 0, 2), line('protein', '12.5', 1, 1)));
    expect(lines).toEqual([
      { macro: 'carbohydrate', total: null, entriesWithout: 2 },
      { macro: 'protein', total: '12.5', entriesWithout: 1 },
    ]);
  });

  test('a complete macro keeps its total and has no entries without', () => {
    expect(macroSummary(macros(line('fat', '7.25', 3)))).toEqual([{ macro: 'fat', total: '7.25', entriesWithout: 0 }]);
  });
});

describe('Task 81 macroBreakdown (C-FO-33)', () => {
  const ten = macros(line('carbohydrate', '10', 1), line('protein', '10', 1), line('fat', '10', 1));

  test('D-512 defaults: 10 g each give 24, 24 and 53 percent from 40, 40 and 90 of 170 kcal', () => {
    expect(MACRO_ENERGY_FACTORS).toEqual({ carbohydrate: '4', protein: '4', fat: '9' });
    const result = macroBreakdown(ten, kcal());
    expect(result?.incomplete).toBe(false);
    expect(result?.shares).toEqual({
      kind: 'shares',
      values: [
        { macro: 'carbohydrate', energy: '40', percent: 24 },
        { macro: 'protein', energy: '40', percent: 24 },
        { macro: 'fat', energy: '90', percent: 53 },
      ],
    });
  });

  test('the shares are not forced to 100 (24 + 24 + 53 = 101)', () => {
    const result = macroBreakdown(ten, kcal());
    const sum = result?.shares.kind === 'shares' ? result.shares.values.reduce((a, v) => a + v.percent, 0) : 0;
    expect(sum).toBe(101);
  });

  test('given factors are used, with exact decimals and half away from zero', () => {
    const factors: EnergyFactors = { carbohydrate: D('1'), protein: D('1'), fat: D('1') };
    // 0.5 / 4 = 12.5 % -> 13; 3.5 / 4 = 87.5 % -> 88
    const day = macros(line('carbohydrate', '0.5', 1), line('protein', '3.5', 1));
    const result = macroBreakdown(day, kcal(), factors);
    expect(result?.shares).toEqual({
      kind: 'shares',
      values: [
        { macro: 'carbohydrate', energy: '0.5', percent: 13 },
        { macro: 'protein', energy: '3.5', percent: 88 },
      ],
    });
  });

  test('null for a day with no entries', () => {
    expect(macroBreakdown(macros(), { journalDate: DAY, lines: [] })).toBeNull();
  });

  test('a day with a kJ line answers kj_entries and keeps the grams lines', () => {
    const totals: DayTotals = {
      journalDate: DAY,
      lines: [
        { unit: 'kcal', totalUnrounded: D('100'), entryCount: 1 },
        { unit: 'kJ', totalUnrounded: D('500'), entryCount: 1 },
      ],
    };
    const result = macroBreakdown(ten, totals);
    expect(result?.shares).toEqual({ kind: 'no_share', reason: 'kj_entries' });
    expect(result?.lines).toHaveLength(3);
  });

  test('a kJ line with no entry does not block the shares', () => {
    const totals: DayTotals = { journalDate: DAY, lines: [{ unit: 'kJ', totalUnrounded: D('0'), entryCount: 0 }] };
    expect(macroBreakdown(ten, totals)?.shares.kind).toBe('shares');
  });

  test('no_macros when no entry carries any macro, with the incomplete state', () => {
    const day = macros(line('carbohydrate', '0', 0, 1), line('protein', '0', 0, 1), line('fat', '0', 0, 1));
    const result = macroBreakdown(day, kcal());
    expect(result?.shares).toEqual({ kind: 'no_share', reason: 'no_macros' });
    expect(result?.incomplete).toBe(true);
  });

  test('zero_energy when the macros with values are all 0 g', () => {
    const result = macroBreakdown(macros(line('carbohydrate', '0', 1), line('fat', '0', 1)), kcal());
    expect(result?.shares).toEqual({ kind: 'no_share', reason: 'zero_energy' });
    expect(result?.incomplete).toBe(false);
  });

  test('incomplete: shares only over the macros with values, never reading a missing one as 0', () => {
    const day = macros(line('carbohydrate', '0', 0, 2), line('protein', '10', 1, 1), line('fat', '10', 1, 1));
    const result = macroBreakdown(day, kcal());
    expect(result?.incomplete).toBe(true);
    expect(result?.shares).toEqual({
      kind: 'shares',
      values: [
        { macro: 'protein', energy: '40', percent: 31 },
        { macro: 'fat', energy: '90', percent: 69 },
      ],
    });
  });
});
