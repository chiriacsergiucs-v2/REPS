// C-ST-24 convertLoadForDisplay (BR-015, TV-015): 1 lb = 0.45359237 kg exactly; a cross-unit comparison shows 2 decimal
// places (half away from zero); the stored value is never rewritten. BR-036 volume load is defined, not displayed in V1.
import { addDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { LoadUnit } from './types.ts';

export const KG_PER_LB = '0.45359237' as Decimal;

/** The exact value in `to` (lb → kg is exact; kg → lb is rounded to 12 places, a display input only). */
export function convertLoad(value: Decimal, from: LoadUnit, to: LoadUnit): Decimal {
  if (from === to) return value;
  return from === 'lb' ? multiplyDecimals(value, KG_PER_LB) : divideRounded(value, KG_PER_LB, 12);
}

/** The value shown beside another unit's sets: converted, then 2 decimal places (BR-015). */
export function convertLoadForDisplay(input: { value: Decimal; from: LoadUnit; to: LoadUnit }): Decimal {
  if (input.from === input.to) return input.value;
  return input.from === 'lb'
    ? divideRounded(multiplyDecimals(input.value, KG_PER_LB), '1' as Decimal, 2)
    : divideRounded(input.value, KG_PER_LB, 2);
}

/**
 * BR-036 VL = Σ reps × load over the given sets (one unit); defined for later features, shown nowhere in V1.
 * Warm-up sets are left out unless `includeWarmups` is true (Question 113, Task 239); the two figures differ only by the
 * flagged sets. A set with no flag counts as a working set.
 */
export function volumeLoad(
  sets: ReadonlyArray<{ loadValue: Decimal; reps: number; isWarmup?: boolean }>,
  options: { includeWarmups?: boolean } = {},
): Decimal {
  const counted = options.includeWarmups === true ? sets : sets.filter((s) => s.isWarmup !== true);
  return counted.reduce<Decimal>(
    (sum, s) => addDecimals(sum, multiplyDecimals(s.loadValue, String(s.reps) as Decimal)),
    '0' as Decimal,
  );
}
