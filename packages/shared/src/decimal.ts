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

/**
 * "90.00" → "90": the database's numeric text keeps its scale; the app holds canonical decimals (D-408). Trailing
 * fraction zeros and a bare point are dropped, and "-0.0" becomes "0". Text without a point is returned as is.
 */
export function canonicalDecimal(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}
