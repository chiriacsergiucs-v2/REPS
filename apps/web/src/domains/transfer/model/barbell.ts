// BR-035 barbell total under a confirmed convention: total = B + 2 × S + K (TV-017, TV-018; T-150). Exact decimal
// arithmetic on canonical strings (D-408), never through a float. SCR-051 offers "total" or "plates per side"
// (G-073, owner decision 2026-12-14); `applyLoadInterpretation` calls this per row. Without a choice imported loads are
// kept as recorded (D-346).
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Invalid } from '../../../shared/errors.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { BarbellConvention } from './types.ts';

const CANONICAL = /^(0|[1-9]\d*)(?:\.(\d*[1-9]))?$/;

function scaled(value: Decimal, scale: number): bigint {
  const [whole = '0', fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(scale, '0'));
}

export function reconstructBarbellTotal(input: BarbellConvention): Result<Decimal, Invalid<keyof BarbellConvention>> {
  for (const field of ['bar', 'perSide', 'collars'] as const) {
    if (!CANONICAL.test(input[field])) return err({ kind: 'invalid', field, code: 'not_a_mass' });
  }
  const scale = Math.max(...[input.bar, input.perSide, input.collars].map((v) => v.split('.')[1]?.length ?? 0));
  const total = scaled(input.bar, scale) + 2n * scaled(input.perSide, scale) + scaled(input.collars, scale);
  const digits = total.toString().padStart(scale + 1, '0');
  const whole = digits.slice(0, digits.length - scale);
  const fraction = digits.slice(digits.length - scale).replace(/0+$/, '');
  return ok((fraction ? `${whole}.${fraction}` : whole) as Decimal);
}
