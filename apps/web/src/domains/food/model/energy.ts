// Portion energy and its display (C-FO-09, C-FO-11; BR-001, BR-006, BR-012, D-303, D-408). Arithmetic is exact: a
// canonical decimal string becomes a scaled BigInt, so no binary float ever touches a value (RISK-019).
import type { Decimal } from '../../../shared/decimal.ts';
import type { Invalid } from '../../../shared/errors.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Basis, DayTotalLine, DayTotals, EnergyUnit, FoodField } from './types.ts';

/** value = n / 10^scale */
type Scaled = { n: bigint; scale: number };

const DECIMAL = /^(-?)(\d+)(?:\.(\d+))?$/;

function toScaled(value: Decimal): Scaled {
  const m = DECIMAL.exec(value);
  if (!m) throw new Error('not a canonical decimal (programming fault)');
  const [, sign = '', whole = '', frac = ''] = m;
  const n = BigInt(`${whole}${frac}`);
  return { n: sign === '-' ? -n : n, scale: frac.length };
}

function fromScaled({ n, scale }: Scaled): Decimal {
  const negative = n < 0n;
  const digits = (negative ? -n : n).toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const frac = digits.slice(digits.length - scale).replace(/0+$/, '');
  const text = frac ? `${whole}.${frac}` : whole;
  return (negative && text !== '0' ? `-${text}` : text) as Decimal;
}

const pow10 = (k: number): bigint => 10n ** BigInt(k);

export function multiplyDecimals(a: Decimal, b: Decimal): Decimal {
  const x = toScaled(a);
  const y = toScaled(b);
  return fromScaled({ n: x.n * y.n, scale: x.scale + y.scale });
}

export function addDecimals(a: Decimal, b: Decimal): Decimal {
  const x = toScaled(a);
  const y = toScaled(b);
  const scale = Math.max(x.scale, y.scale);
  return fromScaled({ n: x.n * pow10(scale - x.scale) + y.n * pow10(scale - y.scale), scale });
}

/** Compares two decimals: -1, 0 or 1. */
export function compareDecimals(a: Decimal, b: Decimal): number {
  const x = toScaled(a);
  const y = toScaled(b);
  const scale = Math.max(x.scale, y.scale);
  const l = x.n * pow10(scale - x.scale);
  const r = y.n * pow10(scale - y.scale);
  return l === r ? 0 : l < r ? -1 : 1;
}

/** BR-006: 0 decimal places, half away from zero, on the exact value. */
export function roundHalfAwayFromZero(value: Decimal): bigint {
  const { n, scale } = toScaled(value);
  if (scale === 0) return n;
  const unit = pow10(scale);
  const magnitude = n < 0n ? -n : n;
  const rounded = (magnitude * 2n + unit) / (unit * 2n);
  return n < 0n ? -rounded : rounded;
}

/** The label quantity factor 1/Q (BR-001): per 100 g or 100 mL → 0.01; per serving → 1. */
const FACTOR: Record<Basis, Decimal> = {
  per_100_g: '0.01' as Decimal,
  per_100_ml: '0.01' as Decimal,
  per_serving: '1' as Decimal,
};

export interface PortionEnergyInput {
  labelEnergyValue: Decimal | null;
  basis: Basis | null;
  portionQuantity: Decimal | null;
}

/** C-FO-09: E = V × P × f, unrounded (BR-001, D-408). Missing or invalid input gives no E (BR-007). */
export function computePortionEnergy(input: PortionEnergyInput): Result<Decimal, Invalid<FoodField>> {
  const { labelEnergyValue: v, basis, portionQuantity: p } = input;
  if (v === null || compareDecimals(v, '0' as Decimal) < 0) {
    return err({ kind: 'invalid', field: 'labelEnergyValue', code: 'required_non_negative' });
  }
  if (basis === null) return err({ kind: 'invalid', field: 'basis', code: 'required' });
  if (p === null || compareDecimals(p, '0' as Decimal) <= 0) {
    return err({ kind: 'invalid', field: 'portionQuantity', code: 'positive' });
  }
  return ok(multiplyDecimals(multiplyDecimals(v, p), FACTOR[basis]));
}

const integerFormat = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });

/** C-FO-11: an energy value as displayed, rounded once (BR-006), in ro-RO notation; the unit is added by the screen. */
export function formatEnergy(value: Decimal): string {
  return integerFormat.format(roundHalfAwayFromZero(value));
}

const UNIT_ORDER: Record<EnergyUnit, number> = { kcal: 0, kJ: 1 };

/** C-FO-11: one line per unit, kcal first, each total rounded once (BR-006, BR-012); `[]` for a day with no entries. */
export function formatDayTotals(totals: DayTotals): DayTotalLine[] {
  return totals.lines
    .filter((line) => line.entryCount > 0)
    .sort((a, b) => UNIT_ORDER[a.unit] - UNIT_ORDER[b.unit])
    .map((line) => ({ unit: line.unit, displayTotal: formatEnergy(line.totalUnrounded), entryCount: line.entryCount }));
}
