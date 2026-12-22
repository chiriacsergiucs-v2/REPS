// The athlete's own read of trainer notes, counted per session (never the text), for the reassign preview (SCR-070). The
// route hands it to the strength screen: strength has no edge to coaching.
import { coachingData } from '@reps/domain-coaching';
import type { Uuid } from '@reps/shared/ids';

/** The number of the athlete's trainer notes on each session; null when a read failed. A few reads at a time. */
export async function sessionNoteCounts(sessionIds: ReadonlyArray<Uuid>): Promise<ReadonlyMap<string, number> | null> {
  const counts = new Map<string, number>();
  for (let i = 0; i < sessionIds.length; i += 6) {
    const read = await Promise.all(
      sessionIds.slice(i, i + 6).map(async (sessionId) => ({
        sessionId,
        found: await coachingData.listSessionNotes({ sessionId }),
      })),
    );
    for (const { sessionId, found } of read) {
      if (!found.ok) return null;
      counts.set(sessionId, found.value.length);
    }
  }
  return counts;
}
