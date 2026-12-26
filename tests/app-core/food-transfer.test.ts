// The day's energy lines and the import preview's source and row texts both apps share (ADR-041).
import { describe, expect, test } from 'vitest';
import { dayTotalLines, entriesText } from '@reps/app-core/food';
import { formatSource, interpretedParts } from '@reps/app-core/transfer';
import type { DayTotals } from '@reps/domain-food';
import { t } from '@reps/i18n';

const totals = (...lines: Array<[string, string, number]>) =>
  ({
    journalDate: '2026-12-01',
    lines: lines.map(([unit, total, entryCount]) => ({ unit, totalUnrounded: total, entryCount })),
  }) as unknown as DayTotals;

describe('dayTotalLines', () => {
  const entries = entriesText(3);

  test('no entry, no line', () => expect(dayTotalLines(totals())).toEqual([]));

  test('kcal first with the count of both units, kJ beside it, never converted', () => {
    const lines = dayTotalLines(totals(['kcal', '500', 2], ['kJ', '900', 1]));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe(t('food.day.total', { kcal: '500', entries }));
    expect(lines[1]).toBe(t('food.day.totalKj', { kj: '900' }));
  });

  test('a unit a goal block already writes is left out and the count stays', () => {
    const both = totals(['kcal', '500', 2], ['kJ', '900', 1]);
    expect(dayTotalLines(both, new Set(['kcal']))[0]).toBe(t('food.day.entriesOnly', { entries }));
    expect(dayTotalLines(both, new Set(['kcal', 'kJ']))).toHaveLength(1);
    expect(dayTotalLines(totals(['kJ', '900', 3]))).toEqual([t('food.day.totalKjOnly', { kj: '900', entries })]);
  });
});

describe('import preview texts', () => {
  test('a file without a known brand stays apart inside "Fișier FIT"', () => {
    expect(formatSource('fit')).toBe(t('activitySource.source.fitFile'));
    expect(formatSource('some_brand_x')).toBe(t('activitySource.source.fitFileNamed', { name: 'some brand x' }));
  });

  test('a row shows what was read, as recorded', () => {
    const row = { date: null, exerciseLabel: 'Squat', load: '37.5', unit: 'kg', reps: 8 };
    expect(interpretedParts(row as never)).toEqual([
      'Squat',
      t('set.summary', { load: '37,5', unit: 'kg', reps: '8' }),
    ]);
    expect(interpretedParts({ ...row, reps: null, exerciseLabel: '' } as never)).toEqual(['37,5 kg']);
    expect(interpretedParts({ ...row, load: null, exerciseLabel: '' } as never)).toEqual([]);
  });
});
