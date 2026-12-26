// Canonical decimal strings: '.' separator, no exponent, no binary float (D-408; contracts.md §1).
import type { Brand } from './ids.ts';
import { err, ok, type Result } from './result.ts';

export type Decimal = Brand<string, 'Decimal'>;

const CANONICAL = /^-?(0|[1-9]\d*)(\.\d*[1-9])?$/;
const TYPED = /^\s*(-?)(\d+)(?:[.,](\d+))?\s*$/;

/** True when `raw` is already a canonical decimal string. */
export function isDecimal(raw: string): raw is Decimal {
  return CANONICAL.test(raw) && raw !== '-0';
}

/**
 * Reads a number typed in Romanian or international form: "37,5" and "37.5" are both 37.5 (CMP-014). A second
 * separator, letters or an empty field is `not_a_number`; the value is never clamped or rounded (ADR-012).
 */
export function parseDecimalRo(raw: string): Result<Decimal, 'not_a_number'> {
  const m = TYPED.exec(raw);
  if (!m) return err('not_a_number');
  const [, sign = '', whole = '', frac = ''] = m;
  const int = whole.replace(/^0+(?=\d)/, '');
  const fraction = frac.replace(/0+$/, '');
  const text = fraction ? `${int}.${fraction}` : int;
  return ok((text === '0' ? '0' : `${sign}${text}`) as Decimal);
}

/** A stored decimal as editable text: comma decimal mark, no grouping, so it parses back exactly (D-352). */
export const inputText = (value: Decimal): string => value.replace('.', ',');

/**
 * "90.00" → "90": the database's numeric text keeps its scale; the app holds canonical decimals (D-408). Trailing
 * fraction zeros and a bare point are dropped, and "-0.0" becomes "0". Text without a point is returned as is.
 */
export function canonicalDecimal(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

// Exact arithmetic on canonical decimals (D-408, Task 884): values are scaled BigInts, never binary floats.

/** value = units / 10^scale */
export type Scaled = { units: bigint; scale: number };

const PARTS = /^(-?)(\d+)(?:\.(\d+))?$/;

export function toScaled(value: Decimal): Scaled {
  const m = PARTS.exec(value);
  if (!m) throw new Error('not a canonical decimal (programming fault)');
  const [, sign = '', whole = '', frac = ''] = m;
  const units = BigInt(`${whole}${frac}`);
  return { units: sign === '-' ? -units : units, scale: frac.length };
}

export function fromUnits(units: bigint, scale: number): Decimal {
  const negative = units < 0n;
  const digits = (negative ? -units : units).toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const frac = digits.slice(digits.length - scale).replace(/0+$/, '');
  const text = frac ? `${whole}.${frac}` : whole;
  return (negative && text !== '0' ? `-${text}` : text) as Decimal;
}

/** The value in units of 10^-scale; null when it has more fraction digits than `scale` (no silent rounding). */
export function toUnits(value: Decimal, scale: number): bigint | null {
  const s = toScaled(value);
  if (s.scale > scale) return null;
  return s.units * 10n ** BigInt(scale - s.scale);
}

/** Both values in units of the finer of their two scales. */
function aligned(a: Decimal, b: Decimal): { l: bigint; r: bigint; scale: number } {
  const x = toScaled(a);
  const y = toScaled(b);
  const scale = Math.max(x.scale, y.scale);
  return { l: x.units * 10n ** BigInt(scale - x.scale), r: y.units * 10n ** BigInt(scale - y.scale), scale };
}

export function multiplyDecimals(a: Decimal, b: Decimal): Decimal {
  const x = toScaled(a);
  const y = toScaled(b);
  return fromUnits(x.units * y.units, x.scale + y.scale);
}

export function addDecimals(a: Decimal, b: Decimal): Decimal {
  const { l, r, scale } = aligned(a, b);
  return fromUnits(l + r, scale);
}

/** Compares two decimals: -1, 0 or 1. */
export function compareDecimals(a: Decimal, b: Decimal): number {
  const { l, r } = aligned(a, b);
  return l === r ? 0 : l < r ? -1 : 1;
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
