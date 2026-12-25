// strength day series (Task 218; PF-051): per session date in a civil range, the confirmed live sessions and their sets,
// counted by `strength_daily_series` (invoker rights, row-level security; the database decides, ADR-009). Counts only:
// no load total, kg and lb are never combined; sets excluded from comparison stay out (BR-016), as in the week summary.
// Kept apart from `StrengthServer` so the owner's screens and their fakes are unchanged.
import type { Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { read } from './server.ts';
import type { ReadError } from './server.ts';

export type StrengthDay = { sessionDate: CivilDate; sessionCount: number; setCount: number };

export interface StrengthSeriesReads {
  /** Days with at least one live session between two civil dates, inclusive, oldest first. */
  getDailySeries(from: CivilDate, to: CivilDate): Promise<Result<StrengthDay[], ReadError>>;
}

export const strengthSeriesReads: StrengthSeriesReads = {
  getDailySeries: (from, to) => read<StrengthDay[]>('strength_daily_series', { p_from: from, p_to: to }),
};
