// food model (C-FO-09, C-FO-11; BR-001, BR-006, BR-007, BR-012, D-303, D-408): portion energy, display rounding and day
// totals, on the FLOW 03 test vectors (TV-001..TV-014, TV-033) and a seeded property test. Exact decimal arithmetic:
// every expected value is a string.
import { describe, expect, test } from 'vitest';
import {
  addDecimals,
  computePortionEnergy,
  formatDayTotals,
  formatEnergy,
  roundHalfAwayFromZero,
  type Basis,
} from '../../../apps/web/src/domains/food/model/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const d = (s: string) => s as Decimal;
const energy = (v: string | null, basis: Basis | null, p: string | null) =>
  computePortionEnergy({
    labelEnergyValue: v === null ? null : d(v),
    basis,
    portionQuantity: p === null ? null : d(p),
  });

describe('computePortionEnergy', () => {
  test('T-044 TV-001 60 kcal per 100 g × 150 g = 90; TV-002 the portion 100 g gives 60', () => {
    expect(energy('60', 'per_100_g', '150')).toEqual({ ok: true, value: '90' });
    expect(energy('60', 'per_100_g', '100')).toEqual({ ok: true, value: '60' });
  });

  test('T-050 TV-004 350 per 100 g as sold × 40 g = 140; TV-005 70 per 100 g prepared × 200 g = 140', () => {
    expect(energy('350', 'per_100_g', '40')).toEqual({ ok: true, value: '140' });
    expect(energy('70', 'per_100_g', '200')).toEqual({ ok: true, value: '140' });
  });

  test('T-053 TV-007 per serving: 120 kcal × 1.5 servings = 180', () => {
    expect(energy('120', 'per_serving', '1.5')).toEqual({ ok: true, value: '180' });
  });

  test('T-051 TV-010 33 per 100 g × 35 g is stored unrounded 11.55 and displayed 12', () => {
    expect(energy('33', 'per_100_g', '35')).toEqual({ ok: true, value: '11.55' });
    expect(formatEnergy(d('11.55'))).toBe('12');
  });

  test('T-054 TV-014 (a) V missing, (b) P = 0, (c) P = −5 give no result with the field named; (d) V = 0 × 250 mL = 0', () => {
    expect(energy(null, 'per_100_g', '150')).toMatchObject({ ok: false, error: { field: 'labelEnergyValue' } });
    expect(energy('60', 'per_100_g', '0')).toMatchObject({
      ok: false,
      error: { field: 'portionQuantity', code: 'positive' },
    });
    expect(energy('60', 'per_100_g', '-5')).toMatchObject({ ok: false, error: { field: 'portionQuantity' } });
    expect(energy('0', 'per_100_ml', '250')).toEqual({ ok: true, value: '0' });
  });

  test('T-054 BR-002 no basis gives no result and names the basis', () => {
    expect(energy('60', null, '150')).toMatchObject({ ok: false, error: { field: 'basis', code: 'required' } });
  });

  test('T-064 TV-009 250 kJ per 100 g × 150 g = 375 kJ (no conversion, D-302)', () => {
    expect(energy('250', 'per_100_g', '150')).toEqual({ ok: true, value: '375' });
  });

  test('T-028 TV-003 a later entry with a new label value does not change an earlier E (pure, inputs reproduce E)', () => {
    const first = energy('60', 'per_100_g', '150');
    const later = energy('64', 'per_100_g', '150');
    expect(later).toEqual({ ok: true, value: '96' });
    expect(first).toEqual({ ok: true, value: '90' });
    expect(energy('60', 'per_100_g', '150')).toEqual(first);
  });
});

describe('display rounding and totals', () => {
  test('T-055 TV-033 two 11.55 kcal entries total 23.1, displayed 23 (sum unrounded, round once)', () => {
    const total = addDecimals(d('11.55'), d('11.55'));
    expect(total).toBe('23.1');
    expect(formatEnergy(total)).toBe('23');
    expect(formatEnergy(d('11.55')) + formatEnergy(d('11.55'))).not.toBe('23');
  });

  test('T-051 BR-006 half away from zero: 0.5 → 1, 1.49 → 1, 2.5 → 3, −2.5 → −3', () => {
    expect(roundHalfAwayFromZero(d('0.5'))).toBe(1n);
    expect(roundHalfAwayFromZero(d('1.49'))).toBe(1n);
    expect(roundHalfAwayFromZero(d('2.5'))).toBe(3n);
    expect(roundHalfAwayFromZero(d('-2.5'))).toBe(-3n);
  });

  test('T-064 TV-009 formatDayTotals gives kcal and kJ as separate lines, kcal first; T-062 an empty day gives none', () => {
    const lines = formatDayTotals({
      journalDate: '2026-12-07' as CivilDate,
      lines: [
        { unit: 'kJ', totalUnrounded: d('375'), entryCount: 1 },
        { unit: 'kcal', totalUnrounded: d('90'), entryCount: 1 },
      ],
    });
    expect(lines).toEqual([
      { unit: 'kcal', displayTotal: '90', entryCount: 1 },
      { unit: 'kJ', displayTotal: '375', entryCount: 1 },
    ]);
    expect(formatDayTotals({ journalDate: '2026-12-07' as CivilDate, lines: [] })).toEqual([]);
  });
});

/** A small deterministic generator (mulberry32), so a failure is reproducible from its seed. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A canonical decimal string from integer digits and a scale, built without any float arithmetic on the value. */
function decimalOf(digits: bigint, scale: number): Decimal {
  const text = digits.toString().padStart(scale + 1, '0');
  const whole = text.slice(0, text.length - scale);
  const frac = text.slice(text.length - scale).replace(/0+$/, '');
  return (frac ? `${whole}.${frac}` : whole) as Decimal;
}

const toRational = (value: string): { n: bigint; den: bigint } => {
  const [w = '', f = ''] = value.split('.');
  return { n: BigInt(`${w}${f}`), den: 10n ** BigInt(f.length) };
};

describe('T-056 property', () => {
  test('T-056 E = V × P / Q exactly; display is half away from zero; no binary-float drift (seed 20261209, 2000 cases)', () => {
    const next = rng(20261209);
    const bases: Basis[] = ['per_100_g', 'per_100_ml', 'per_serving'];
    for (let i = 0; i < 2000; i += 1) {
      const v = decimalOf(BigInt(Math.floor(next() * 1_000_000)), Math.floor(next() * 4));
      const p = decimalOf(BigInt(1 + Math.floor(next() * 100_000)), Math.floor(next() * 4));
      const basis = bases[Math.floor(next() * 3)] as Basis;
      const result = computePortionEnergy({ labelEnergyValue: v, basis, portionQuantity: p });
      expect(result.ok).toBe(true);
      if (!result.ok) continue;
      // E × Q = V × P, as exact rationals.
      const e = toRational(result.value);
      const vr = toRational(v);
      const pr = toRational(p);
      const q = basis === 'per_serving' ? 1n : 100n;
      expect(e.n * q * vr.den * pr.den).toBe(vr.n * pr.n * e.den);
      // Rounding half away from zero for E ≥ 0: E − R is in [−1/2, 1/2), so an exact half rounds up.
      const r = roundHalfAwayFromZero(result.value);
      const twice = 2n * e.n - 2n * r * e.den;
      expect(twice >= -e.den && twice < e.den).toBe(true);
    }
  });
});
