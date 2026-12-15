// C-TR-10 exportFood: the caller's own live food entries between two civil dates and the day totals as read (Task 98).
// Loaded on demand by `transferData.exportFood` so the start bundle does not carry it (QG-18, D-481). A read with no
// operation id and no client id (contracts.md §3): only the caller's own rows come back.
import { callFunction } from '../../../platform/backend/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { Invalid, Transport, Unauthenticated } from '../../../shared/errors.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { CivilDate } from '../../../shared/time.ts';
import type { FoodEntry } from '../../food/index.ts';
import type { FoodExport } from '../model/index.ts';

/** C-TR-10 refuses a range that is missing a bound or ends before it starts, as a typed value. */
export type FoodExportError = Unauthenticated | Transport | Invalid<'from' | 'to'>;

/** "90.00" → "90": numeric text keeps its scale; the app holds canonical decimals (D-408). */
function canonical(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

export async function readFoodExport(from: CivilDate, to: CivilDate): Promise<Result<FoodExport, FoodExportError>> {
  const outcome = await callFunction('transfer_export_food', { p_from: from, p_to: to });
  if (outcome.kind === 'offline' || outcome.kind === 'unconfirmed') return err({ kind: outcome.kind });
  if (outcome.kind !== 'answer') return err({ kind: 'unauthenticated' });
  const body = outcome.body as
    { ok: true; value: FoodExport } | { ok: false; error: { kind: string; field?: string; code?: string } };
  if (!body.ok) {
    const e = body.error;
    return e.kind === 'invalid' && (e.field === 'from' || e.field === 'to')
      ? err({ kind: 'invalid', field: e.field, code: e.code ?? 'invalid' })
      : err({ kind: 'unauthenticated' });
  }
  const { entries, totals } = body.value;
  const dec = (v: Decimal | null): Decimal | null => (v === null ? null : canonical(v));
  const canonicalEntry = (e: FoodEntry): FoodEntry => ({
    ...e,
    labelEnergyValue: canonical(e.labelEnergyValue),
    energyValue: canonical(e.energyValue),
    portionQuantity: dec(e.portionQuantity),
    proteinPerBasis: dec(e.proteinPerBasis),
    fatPerBasis: dec(e.fatPerBasis),
    carbohydratePerBasis: dec(e.carbohydratePerBasis),
  });
  return ok({
    entries: entries.map(canonicalEntry),
    totals: totals.map((row) => ({ ...row, totalUnrounded: canonical(row.totalUnrounded) })),
  });
}
