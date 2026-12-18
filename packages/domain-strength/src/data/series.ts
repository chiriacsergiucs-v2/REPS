// strength day series (Task 218; PF-051): per session date in a civil range, the confirmed live sessions and their sets,
// read through the existing owner-only session list (`strength_list_sessions`, row-level security; the database decides,
// ADR-009). Counts only: no load total, kg and lb are never combined; sets excluded from comparison stay out (BR-016), as
// in the week summary. Kept apart from `StrengthServer` so the owner's screens and their fakes are unchanged.
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { backendServer } from './server.ts';
import type { ReadError } from './server.ts';

export type StrengthDay = { sessionDate: CivilDate; sessionCount: number; setCount: number };

export interface StrengthSeriesReads {
  /** Days with at least one live session between two civil dates, inclusive, oldest first. */
  getDailySeries(from: CivilDate, to: CivilDate): Promise<Result<StrengthDay[], ReadError>>;
}

export const strengthSeriesReads: StrengthSeriesReads = {
  async getDailySeries(from, to) {
    const sessions = await backendServer.listSessions(from, to);
    if (!sessions.ok) return err(sessions.error);
    const byDate = new Map<CivilDate, StrengthDay>();
    for (const s of sessions.value) {
      if (s.deletedAt !== null || s.sessionDate < from || s.sessionDate > to) continue;
      const day = byDate.get(s.sessionDate) ?? { sessionDate: s.sessionDate, sessionCount: 0, setCount: 0 };
      day.sessionCount += 1;
      day.setCount += s.sets.filter((set) => !set.excludedFromComparison).length;
      byDate.set(s.sessionDate, day);
    }
    return ok([...byDate.values()].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate)));
  },
};
