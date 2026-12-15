// C-ST-27 estimateOneRepMax (F-055; ADR-029, D-497, D-498): the Epley estimate, load x (1 + reps / 30), rounded to two
// decimal places half away from zero, in the unit of the set. Pure and exact (D-408): scaled integers, no binary float.
// A load of 0 or less, reps below 1 or above 12 (D-498) and a set excluded from comparison (D-346) have no estimate:
// the answer is null and a caller never shows a zero. The estimate is a label beside the raw set, never a replacement.
import type { Decimal } from '../../../shared/decimal.ts';
import { compare, divideRounded, multiply } from './decimal-math.ts';
import type { LoadUnit, OneRepMaxEstimate, PerformedSet } from './types.ts';

/** The rep ceiling of the estimate (D-498, owner choice). */
export const ESTIMATE_MAX_REPS = 12;
/** The model shown with every estimate (D-497). */
export const EPLEY_MODEL = { name: 'Epley', version: 1 } as const;

export function estimateOneRepMax(input: {
  loadValue: Decimal;
  loadUnit: LoadUnit;
  reps: number;
}): OneRepMaxEstimate | null {
  const { loadValue, loadUnit, reps } = input;
  if (!Number.isInteger(reps) || reps < 1 || reps > ESTIMATE_MAX_REPS) return null;
  if (compare(loadValue, '0' as Decimal) <= 0) return null;
  // load x (30 + reps) / 30 is load x (1 + reps / 30) without an intermediate rounding.
  const value = divideRounded(multiply(loadValue, String(30 + reps) as Decimal), '30' as Decimal, 2);
  return { value, unit: loadUnit, model: 'epley', version: 1 };
}

/** The estimate of one performed set: none for a set excluded from comparison (D-346, AC-F055-02). */
export function estimateForSet(set: Pick<PerformedSet, 'loadValue' | 'loadUnit' | 'reps' | 'excludedFromComparison'>) {
  return set.excludedFromComparison ? null : estimateOneRepMax(set);
}
