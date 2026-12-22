// BR-035 barbell total under a confirmed convention: total = B + 2 × S + K (TV-017, TV-018; T-150). Exact decimal
// arithmetic on canonical strings (D-408), never through a float. SCR-051 offers "total" or "plates per side"
// (G-073, owner decision 2026-12-14); `applyLoadInterpretation` calls this per row. Without a choice imported loads are
// kept as recorded (D-346).
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import { addDecimals, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { BarbellConvention } from './types.ts';

const CANONICAL = /^(0|[1-9]\d*)(?:\.(\d*[1-9]))?$/;

export function reconstructBarbellTotal(input: BarbellConvention): Result<Decimal, Invalid<keyof BarbellConvention>> {
  for (const field of ['bar', 'perSide', 'collars'] as const) {
    if (!CANONICAL.test(input[field])) return err({ kind: 'invalid', field, code: 'not_a_mass' });
  }
  const sides = multiplyDecimals('2' as Decimal, input.perSide);
  return ok(addDecimals(addDecimals(input.bar, sides), input.collars));
}
