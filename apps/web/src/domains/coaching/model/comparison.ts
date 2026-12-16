// C-CH-12 selectComparisonSets (F-090, D-353, AC-F090-04, TV-016): for each exercise of a session, the sets of the
// previous readable confirmed session that contains it. "Previous" follows BR-016's ordering (D-350): session date,
// then confirmation time, descending; a session ordered at or after the viewed one is never "previous". Sets marked
// excluded from comparison are skipped (D-346); a session whose sets of the exercise are all excluded does not count.
// Pure, and no aggregate over the client's entries is computed (BR-025): the sets are returned as recorded.
import type { WorkoutSession } from '../../strength/index.ts';
import type { ComparisonSets } from './types.ts';

/** Negative when `a` comes before `b` in time (D-350: date, then confirmation time). */
function chronological(a: WorkoutSession, b: WorkoutSession): number {
  if (a.sessionDate !== b.sessionDate) return a.sessionDate < b.sessionDate ? -1 : 1;
  if (a.confirmedAt !== b.confirmedAt) return a.confirmedAt < b.confirmedAt ? -1 : 1;
  return 0;
}

export function selectComparisonSets(session: WorkoutSession, readable: ReadonlyArray<WorkoutSession>): ComparisonSets {
  const earlier = readable
    .filter((s) => s.id !== session.id && s.deletedAt === null && chronological(s, session) < 0)
    .sort((a, b) => chronological(b, a));
  const out: ComparisonSets = {};
  for (const set of session.sets) {
    if (set.exerciseId in out) continue;
    let found: ComparisonSets[string] = null;
    for (const previous of earlier) {
      const sets = previous.sets.filter((s) => s.exerciseId === set.exerciseId && !s.excludedFromComparison);
      if (sets.length > 0) {
        found = { sessionDate: previous.sessionDate, sets };
        break;
      }
    }
    out[set.exerciseId] = found;
  }
  return out;
}
