// Water (F-091; contracts.md §2.4 C-FO-13..C-FO-16; ADR-025, D-477). Whole millilitres above zero, never rounded or
// clamped (QG-15). Owner-only: no trainer type exists in this file.
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { CivilDate, IanaZone, Instant } from '../../../shared/time.ts';

export type WaterEntry = {
  id: Uuid;
  clientId: AccountId;
  journalDate: CivilDate;
  amountMl: number;
  entryZone: IanaZone;
  deletedAt: Instant | null;
  revision: number;
};
export type WaterEntryInput = { journalDate: CivilDate; amountMl: number; entryZone: IanaZone };
export type WaterError =
  | Invalid<'amountMl' | 'journalDate' | 'entryZone' | 'baseRevision'>
  | NotFound
  | StaleRevision<WaterEntry>
  | CommonCommandError;
export type WaterDay = { entries: WaterEntry[]; totalMl: number };

/** The quick-add amounts of the food day, in millilitres (D-477; screen defaults, not goals). */
export const WATER_QUICK_ML: readonly number[] = [250, 500];

/** C-FO-16: "250" is valid; "", "0", "-5", "2,5" and "2.5" are refused with their field and code, nothing rounded. */
export function validateWaterAmount(raw: string): Result<number, Invalid<'amountMl'>> {
  const text = raw.trim();
  if (text === '') return err({ kind: 'invalid', field: 'amountMl', code: 'required' });
  if (!/^\d+$/.test(text)) return err({ kind: 'invalid', field: 'amountMl', code: 'whole_positive' });
  const amount = Number(text);
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return err({ kind: 'invalid', field: 'amountMl', code: 'whole_positive' });
  return ok(amount);
}
