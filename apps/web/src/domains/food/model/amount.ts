// Display of a nutrient amount (F-094; D-483). Kept apart from `nutrients.ts` so the model files form no import cycle.
import type { Decimal } from '../../../shared/decimal.ts';
import { multiplyDecimals, roundHalfAwayFromZero } from './energy.ts';

/** A nutrient amount for display: one decimal place at most, half away from zero, ro-RO comma (BR-006 pattern). */
export function formatAmount(value: Decimal): string {
  const tenths = roundHalfAwayFromZero(multiplyDecimals(value, '10' as Decimal));
  const whole = tenths / 10n;
  const rest = tenths % 10n;
  return rest === 0n ? whole.toString() : `${whole.toString()},${rest.toString()}`;
}
