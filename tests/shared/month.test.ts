// Task 819 (ledger S38): parseCivilMonth, addMonths and formatMonth.
import { describe, expect, test } from 'vitest';
import { formatMonth } from '@reps/i18n';
import { addMonths, parseCivilMonth, type CivilMonth } from '@reps/shared/time';

const month = (raw: string) => raw as CivilMonth;

describe('parseCivilMonth', () => {
  test('accepts YYYY-MM with a month from 01 to 12', () => {
    expect(parseCivilMonth('2026-12')).toEqual({ ok: true, value: '2026-12' });
    expect(parseCivilMonth('2026-01')).toEqual({ ok: true, value: '2026-01' });
  });
  test('refuses month 00, 13, a date, a short year and text', () => {
    for (const raw of ['2026-00', '2026-13', '2026-12-01', '26-12', 'dec 2026', '']) {
      expect(parseCivilMonth(raw)).toEqual({ ok: false, error: 'not_a_month' });
    }
  });
});

describe('addMonths', () => {
  test('moves inside a year and across year ends in both directions', () => {
    expect(addMonths(month('2026-05'), 1)).toBe('2026-06');
    expect(addMonths(month('2026-12'), 1)).toBe('2027-01');
    expect(addMonths(month('2026-01'), -1)).toBe('2025-12');
    expect(addMonths(month('2026-03'), 24)).toBe('2028-03');
    expect(addMonths(month('2026-03'), 0)).toBe('2026-03');
  });
});

describe('formatMonth', () => {
  test('a month as Romanian text with its year', () => {
    expect(formatMonth(month('2026-12'))).toBe('decembrie 2026');
    expect(formatMonth(month('2027-03'))).toBe('martie 2027');
  });
});
