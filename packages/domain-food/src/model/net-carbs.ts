// Net carbohydrate (Task 304, PT-601; PF-021). The rule is the owner's answer to Question 105 (2026-12-17): net
// carbohydrate = carbohydrate minus fibre, the EU label view; sugar alcohols are NOT subtracted, so no sugar-alcohol
// value is read. An unknown carbohydrate or fibre value gives an unknown result, never 0 (BR-008, AC-F094-02). Values are
// exact decimals (D-408), no binary float. A result below zero (fibre above carbohydrate) is a typed error with a message
// key, never clamped to 0 (QG-15). Per entry the amounts are value per basis x portion x the basis factor (BR-001), as the
// day macro view computes them. A day sums the entries that have a result and counts the entries without one; the
// setting that switches the view on is `food_settings.net_carbs_mode` (Task 303, C-FO-40). Does not store anything and does
// not change the energy totals. Pure: imports only the kernel (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDecimals, compareDecimals, multiplyDecimals } from './energy.ts';
import type { Basis, FoodEntry } from './types.ts';

/** The result is `unknown` when carbohydrate or fibre is not known; `known` carries the exact unrounded value. */
export type NetCarbs = { kind: 'known'; grams: Decimal } | { kind: 'unknown' };

/** Fibre is above carbohydrate: the result would be negative. `entryId` names the entry in a day sum. */
export type NetCarbsError = {
  kind: 'invalid';
  field: 'netCarbs';
  code: 'negative';
  messageKey: 'food.netCarbs.negative';
  entryId?: Uuid;
};

const ZERO = '0' as Decimal;
const FACTOR: Record<Basis, Decimal> = {
  per_100_g: '0.01' as Decimal,
  per_100_ml: '0.01' as Decimal,
  per_serving: '1' as Decimal,
};

const negate = (value: Decimal): Decimal => (value === ZERO ? ZERO : (`-${value}` as Decimal));

/** Carbohydrate minus fibre, both in grams. Either one null gives `unknown`; fibre above carbohydrate is an error. */
export function netCarbs(carbohydrate: Decimal | null, fibre: Decimal | null): Result<NetCarbs, NetCarbsError> {
  if (carbohydrate === null || fibre === null) return ok({ kind: 'unknown' });
  if (compareDecimals(fibre, carbohydrate) > 0) {
    return err({ kind: 'invalid', field: 'netCarbs', code: 'negative', messageKey: 'food.netCarbs.negative' });
  }
  return ok({ kind: 'known', grams: addDecimals(carbohydrate, negate(fibre)) });
}

type EntryAmounts = Pick<FoodEntry, 'basis' | 'portionQuantity' | 'carbohydratePerBasis' | 'fibrePerBasis'>;

/** The net carbohydrate of the portion eaten. An energy-only entry has no basis, no macros and no portion: unknown. */
export function entryNetCarbs(entry: EntryAmounts): Result<NetCarbs, NetCarbsError> {
  if (entry.basis === 'whole_portion' || entry.portionQuantity === null) return ok({ kind: 'unknown' });
  const factor = multiplyDecimals(entry.portionQuantity, FACTOR[entry.basis]);
  const amount = (perBasis: Decimal | null): Decimal | null =>
    perBasis === null ? null : multiplyDecimals(perBasis, factor);
  return netCarbs(amount(entry.carbohydratePerBasis), amount(entry.fibrePerBasis));
}

export type DayNetCarbs = {
  /** Exact sum over the entries with a result; null when no entry has one (unknown, never 0). */
  grams: Decimal | null;
  entriesWithValue: number;
  /** Entries whose carbohydrate or fibre is unknown; above 0 means the sum is incomplete. */
  entriesWithout: number;
};

/** The net carbohydrate of a day's live entries (per day, from the same per-entry result). The first negative entry is the error. */
export function dayNetCarbs(
  entries: readonly EntryAmounts[] & readonly Partial<Pick<FoodEntry, 'id'>>[],
): Result<DayNetCarbs, NetCarbsError> {
  let grams: Decimal | null = null;
  let entriesWithValue = 0;
  let entriesWithout = 0;
  for (const entry of entries) {
    const net = entryNetCarbs(entry);
    if (!net.ok) return err(entry.id === undefined ? net.error : { ...net.error, entryId: entry.id });
    if (net.value.kind === 'unknown') {
      entriesWithout += 1;
      continue;
    }
    entriesWithValue += 1;
    grams = grams === null ? net.value.grams : addDecimals(grams, net.value.grams);
  }
  return ok({ grams, entriesWithValue, entriesWithout });
}
