// C-ST-18 computePlateBreakdown (F-051, BR-034, D-331): an exact bounded search in thousandths of the unit. Per side
// S = (T − B − K) / 2 with K = 2c when collars are counted. The answer uses the fewest plates, ties broken by larger
// plates first; an infeasible S gives the nearest achievable totals below and above. Every mass is the client's input:
// there is no default bar mass and no default plate set (D-331). One unit for all inputs (TV-031). Pure: it writes
// nothing (AC-F051-04).
import { fromUnits, toUnits, type Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { Equipment, LoadUnit, PlateError, PlateResult } from './types.ts';

const SCALE = 3; // thousandths (BR-034)

export type PlateInput = {
  target: Decimal;
  targetUnit: LoadUnit;
  equipment: Pick<Equipment, 'unit' | 'barMass' | 'collarsCounted' | 'collarMass' | 'platePairs'>;
};

const invalid = (field: PlateError['field'], code: string): Result<never, PlateError> =>
  err({ kind: 'invalid', field, code });

/** A mass in thousandths: null when negative, not exact in thousandths, or (if `positive`) not above 0. */
function units(value: Decimal, positive: boolean): bigint | null {
  if (value.startsWith('-')) return null;
  const u = toUnits(value, SCALE);
  if (u === null) return null;
  return positive && u <= 0n ? null : u;
}

type Combo = { counts: number[]; plates: number };

/** True when a is preferred: fewer plates, then the larger plate first (types are sorted largest first). */
function better(a: Combo, b: Combo): boolean {
  if (a.plates !== b.plates) return a.plates < b.plates;
  for (let i = 0; i < a.counts.length; i += 1) {
    const x = a.counts[i] ?? 0;
    const y = b.counts[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * Every reachable per-side sum (thousandths) with its preferred combination. With `limit`, a sum above it is kept only
 * as the first overshoot of a partial sum: adding plates past it can never be the nearest sum above the target, so the
 * map stays bounded by the target instead of by the whole plate set (A9-10).
 */
export function reachableSums(
  types: ReadonlyArray<{ mass: bigint; pairs: number }>,
  limit?: bigint,
): Map<bigint, Combo> {
  let sums = new Map<bigint, Combo>([[0n, { counts: [], plates: 0 }]]);
  types.forEach((type, index) => {
    const next = new Map<bigint, Combo>();
    for (const [sum, combo] of sums) {
      for (let k = 0; k <= type.pairs; k += 1) {
        const total = sum + type.mass * BigInt(k);
        const counts = [...combo.counts];
        counts[index] = k;
        const candidate = { counts, plates: combo.plates + k };
        const current = next.get(total);
        if (!current || better(candidate, current)) next.set(total, candidate);
        if (limit !== undefined && total > limit) break;
      }
    }
    sums = next;
  });
  return sums;
}

export function computePlateBreakdown(input: PlateInput): Result<PlateResult, PlateError> {
  const { equipment } = input;
  if (input.targetUnit !== equipment.unit) return invalid('unit', 'mixed_units'); // TV-031
  const target = units(input.target, true);
  if (target === null) return invalid('target', 'not_positive');
  const bar = equipment.barMass === null ? null : units(equipment.barMass, true);
  if (bar === null) return invalid('barMass', 'not_positive');
  let collars = 0n;
  if (equipment.collarsCounted) {
    const c = equipment.collarMass === null ? null : units(equipment.collarMass, false);
    if (c === null) return invalid('collarMass', 'required');
    collars = 2n * c;
  }
  if (equipment.platePairs.length === 0) return invalid('platePairs', 'required'); // F-051 E3
  const merged = new Map<bigint, number>();
  for (const pair of equipment.platePairs) {
    const m = units(pair.mass, true);
    if (m === null || !Number.isSafeInteger(pair.pairs) || pair.pairs < 1) return invalid('platePairs', 'invalid');
    merged.set(m, (merged.get(m) ?? 0) + pair.pairs);
  }
  const types = [...merged]
    .map(([mass, pairs]) => ({ mass, pairs }))
    .sort((a, b) => (a.mass === b.mass ? 0 : a.mass > b.mass ? -1 : 1));

  const twiceSide = target - bar - collars;
  if (twiceSide < 0n) return ok({ kind: 'below_bar' });
  if (twiceSide === 0n) return ok({ kind: 'bar_only' });
  const sums = reachableSums(types, twiceSide / 2n + 1n);
  const total = (side: bigint) => fromUnits(bar + collars + 2n * side, SCALE);
  const exact = twiceSide % 2n === 0n ? sums.get(twiceSide / 2n) : undefined;
  if (exact) {
    const perSide = types
      .map((type, i) => ({ mass: fromUnits(type.mass, SCALE), count: exact.counts[i] ?? 0 }))
      .filter((p) => p.count > 0);
    return ok({ kind: 'plates', perSide });
  }
  let below: bigint | null = null;
  let above: bigint | null = null;
  for (const sum of sums.keys()) {
    if (2n * sum < twiceSide && (below === null || sum > below)) below = sum;
    if (2n * sum > twiceSide && (above === null || sum < above)) above = sum;
  }
  return ok({
    kind: 'cannot_be_assembled',
    below: below === null ? null : total(below),
    above: above === null ? null : total(above),
  });
}

/** A typed number of plate pairs: digits only, at least 1 (Number() would read 1e1 and 0x10); else null (QG-15). */
export function parsePairCount(raw: string): number | null {
  const n = /^[0-9]+$/.test(raw) ? Number(raw) : 0;
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}
