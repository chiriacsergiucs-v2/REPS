// Exact decimal arithmetic on canonical strings (D-408): values are scaled BigInts, never binary floats. Used by the
// load conversion (BR-015), the plate search in thousandths (BR-034) and the volume load (BR-036).
import type { Decimal } from '../../../shared/decimal.ts';

export type Scaled = { units: bigint; scale: number };

export function toScaled(value: Decimal): Scaled {
  const negative = value.startsWith('-');
  const [whole = '0', frac = ''] = (negative ? value.slice(1) : value).split('.');
  const units = BigInt(`${whole}${frac}` || '0');
  return { units: negative ? -units : units, scale: frac.length };
}

/** The value in units of 10^-scale; null when it has more fraction digits than `scale` (no silent rounding). */
export function toUnits(value: Decimal, scale: number): bigint | null {
  const s = toScaled(value);
  if (s.scale > scale) return null;
  return s.units * 10n ** BigInt(scale - s.scale);
}

export function fromUnits(units: bigint, scale: number): Decimal {
  const negative = units < 0n;
  const digits = (negative ? -units : units).toString().padStart(scale + 1, '0');
  const whole = scale === 0 ? digits : digits.slice(0, -scale);
  const frac = scale === 0 ? '' : digits.slice(-scale).replace(/0+$/, '');
  const text = frac ? `${whole}.${frac}` : whole;
  return (negative && text !== '0' ? `-${text}` : text) as Decimal;
}

export function multiply(a: Decimal, b: Decimal): Decimal {
  const x = toScaled(a);
  const y = toScaled(b);
  return fromUnits(x.units * y.units, x.scale + y.scale);
}

export function add(a: Decimal, b: Decimal): Decimal {
  const x = toScaled(a);
  const y = toScaled(b);
  const scale = Math.max(x.scale, y.scale);
  return fromUnits(x.units * 10n ** BigInt(scale - x.scale) + y.units * 10n ** BigInt(scale - y.scale), scale);
}

/** numerator / denominator rounded to `places` decimals, half away from zero. */
export function divideRounded(numerator: Decimal, denominator: Decimal, places: number): Decimal {
  const n = toScaled(numerator);
  const d = toScaled(denominator);
  if (d.units === 0n) throw new Error('division by zero (programming fault)');
  // value = (n.units / 10^n.scale) / (d.units / 10^d.scale); result units = value * 10^places
  let num = n.units * 10n ** BigInt(d.scale + places);
  let den = d.units * 10n ** BigInt(n.scale);
  if (den < 0n) {
    num = -num;
    den = -den;
  }
  const negative = num < 0n;
  const abs = negative ? -num : num;
  const q = abs / den;
  const rounded = (abs % den) * 2n >= den ? q + 1n : q;
  return fromUnits(negative ? -rounded : rounded, places);
}

export function roundTo(value: Decimal, places: number): Decimal {
  return divideRounded(value, '1' as Decimal, places);
}

export function compare(a: Decimal, b: Decimal): number {
  const x = toScaled(a);
  const y = toScaled(b);
  const scale = Math.max(x.scale, y.scale);
  const l = x.units * 10n ** BigInt(scale - x.scale);
  const r = y.units * 10n ** BigInt(scale - y.scale);
  return l === r ? 0 : l < r ? -1 : 1;
}
