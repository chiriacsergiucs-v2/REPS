// food read of the owner-only view `food_week_totals` (Task 221 over Task 219; PF-052): per week and energy unit, the sum of
// the entries' energy and their count. Owner-only (BR-025): the view filters on the caller, so a trainer reads nothing.
// kcal and kJ stay separate lines, never converted or combined (BR-003). Kept apart from `FoodData` so the day screens and
// their fakes are unchanged; the weekly screen passes it as a prop.
import { query } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { DayTotals, EnergyUnit } from '../model/types.ts';
import type { ReadError } from './index.ts';

export type WeekTotals = { weekStart: CivilDate; lines: DayTotals['lines'] };

export interface FoodWeekReads {
  /** The totals of the week that starts on this Monday (D-334); `lines` is empty for a week with no entry. */
  getWeekTotals(weekStart: CivilDate): Promise<Result<WeekTotals, ReadError>>;
}

type Row = { weekStart: CivilDate; unit: EnergyUnit; totalUnrounded: string; entryCount: number };
const COLUMNS = 'weekStart:week_start,unit:energy_unit,totalUnrounded:total_unrounded::text,entryCount:entry_count';

function canonical(value: string): Decimal {
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

export const foodWeekReads: FoodWeekReads = {
  async getWeekTotals(weekStart) {
    const rows = await query<Row>('food_week_totals', COLUMNS, { week_start: weekStart });
    if (!rows.ok)
      return err(
        rows.error.kind === 'sql_error'
          ? { kind: 'unauthenticated' }
          : rows.error.kind === 'truncated'
            ? { kind: 'unconfirmed' }
            : rows.error,
      );
    const lines = rows.value
      .filter((row) => row.weekStart === weekStart)
      .map((row) => ({
        unit: row.unit,
        totalUnrounded: canonical(row.totalUnrounded),
        entryCount: Number(row.entryCount),
      }));
    return ok({ weekStart, lines });
  },
};
