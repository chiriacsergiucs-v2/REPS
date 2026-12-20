// strength read of the owner-only view `strength_week_summary` (Task 221 over Task 220; PF-052): per week, the confirmed
// live sessions and the sets and reps of those sessions (sets excluded from comparison stay out, BR-016). No load total:
// kg and lb are never combined. Owner-only: the view filters on the caller, so a trainer reads nothing (D-409). Kept apart
// from `StrengthServer` so the owner's screens and their fakes are unchanged; the weekly screen passes it as a prop.
import { query } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { ReadError } from './server.ts';

export type WeekSummary = { weekStart: CivilDate; sessionCount: number; setCount: number; repCount: number };

export interface StrengthWeekReads {
  /** The summary of the week that starts on this Monday (D-334); `null` for a week with no session. */
  getWeekSummary(weekStart: CivilDate): Promise<Result<WeekSummary | null, ReadError>>;
}

const COLUMNS = 'weekStart:week_start,sessionCount:session_count,setCount:set_count,repCount:rep_count';

export const strengthWeekReads: StrengthWeekReads = {
  async getWeekSummary(weekStart) {
    const rows = await query<WeekSummary>('strength_week_summary', COLUMNS, { week_start: weekStart });
    if (!rows.ok)
      return err(
        rows.error.kind === 'sql_error'
          ? { kind: 'unauthenticated' }
          : rows.error.kind === 'truncated'
            ? { kind: 'unconfirmed' }
            : rows.error,
      );
    const row = rows.value.find((r) => r.weekStart === weekStart);
    return ok(
      row
        ? {
            weekStart,
            sessionCount: Number(row.sessionCount),
            setCount: Number(row.setCount),
            repCount: Number(row.repCount),
          }
        : null,
    );
  },
};
