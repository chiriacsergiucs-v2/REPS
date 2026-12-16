// T-216 (QG-07, ADR-014): Romanian formatting through Intl ro-RO, and an unknown i18n key fails typecheck.
import { describe, expect, test } from 'vitest';
import { formatCivilDate, formatDecimal, formatQuantity, plural, t } from '../../apps/web/src/platform/i18n/index.ts';
import { ro } from '../../apps/web/src/platform/i18n/ro.ts';
import { parseDecimalRo, type Decimal } from '../../apps/web/src/shared/decimal.ts';
import type { CivilDate } from '../../apps/web/src/shared/time.ts';

describe('T-216 Romanian formatting and typed keys', () => {
  test('T-216 37.5 renders as "37,5 kg"', () => {
    expect(formatQuantity('37.5' as Decimal, 'kg').replace(/\u00a0/g, ' ')).toBe('37,5 kg');
  });

  test('T-216 decimals use the ro-RO comma and are formatted from the string, never rounded through a float', () => {
    expect(formatDecimal('90' as Decimal)).toBe('90');
    expect(formatDecimal('0.1' as Decimal)).toBe('0,1');
    expect(formatDecimal('12345.678' as Decimal)).toBe('12.345,678');
    expect(formatDecimal('0.30000000000000004' as Decimal)).toBe('0,30000000000000004');
  });

  test('T-216 typed input accepts "37,5" and "37.5" and rejects "3,7,5" (CMP-014 parser)', () => {
    expect(parseDecimalRo('37,5')).toEqual({ ok: true, value: '37.5' });
    expect(parseDecimalRo('37.5')).toEqual({ ok: true, value: '37.5' });
    expect(parseDecimalRo(' 007,50 ')).toEqual({ ok: true, value: '7.5' });
    expect(parseDecimalRo('3,7,5')).toEqual({ ok: false, error: 'not_a_number' });
    expect(parseDecimalRo('')).toEqual({ ok: false, error: 'not_a_number' });
    expect(parseDecimalRo('1e3')).toEqual({ ok: false, error: 'not_a_number' });
  });

  test('T-216 civil dates render in Romanian without a zone shift', () => {
    expect(formatCivilDate('2026-12-07' as CivilDate)).toBe('7 dec. 2026');
    expect(formatCivilDate('2026-10-25' as CivilDate, 'long')).toBe('25 octombrie 2026');
  });

  test('T-216 G-029 the day-and-month style is "7 dec." without the year (screens.md dates as `7 dec.`)', () => {
    expect(formatCivilDate('2026-12-07' as CivilDate, 'dayMonth')).toBe('7 dec.');
    expect(formatCivilDate('2027-01-01' as CivilDate, 'dayMonth')).toBe('1 ian.');
    expect(formatCivilDate('2026-12-07' as CivilDate)).toBe('7 dec. 2026');
  });

  test('T-216 Romanian plural forms: one, few and the "de" form from 20', () => {
    const forms = { one: '1 set', few: 'seturi', other: 'de seturi' };
    expect(plural(1, forms)).toBe('1 set');
    expect(plural(2, forms)).toBe('seturi');
    expect(plural(19, forms)).toBe('seturi');
    expect(plural(20, forms)).toBe('de seturi');
    expect(plural(102, forms)).toBe('seturi');
  });

  test('T-216 t() returns the Romanian text of a known key', () => {
    expect(t('notFound.title')).toBe('Pagina nu există.');
    expect(t('nav.workouts')).toBe(ro['nav.workouts']);
  });

  test('T-216 an unknown key fails typecheck', () => {
    // The directive below is itself the assertion: if 'no.such.key' ever type-checks, `pnpm typecheck` fails with
    // "Unused '@ts-expect-error' directive" (QG-02, QG-07).
    // @ts-expect-error T-216: an unknown i18n key is a type error
    const call = () => t('no.such.key');
    expect(call).not.toThrow();
  });

  test('T-216 every text uses comma-below ș and ț, never the cedilla forms (ADR-014)', () => {
    for (const text of Object.values(ro)) expect(text).not.toMatch(/[şţŞŢ]/);
  });
});
