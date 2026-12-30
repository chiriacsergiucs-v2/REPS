// The athlete's own read of trainer notes, counted per session (never the text), for the reassign preview (SCR-070). The
// route hands it to the strength screen: strength has no edge to coaching.
import { coachingData } from '@reps/domain-coaching';
import type { Uuid } from '@reps/shared/ids';

/** The number of the athlete's trainer notes on each session that has any (C-CH-24); null when the read failed. */
export async function sessionNoteCounts(sessionIds: ReadonlyArray<Uuid>): Promise<ReadonlyMap<string, number> | null> {
  const found = await coachingData.countSessionNotes({ sessionIds });
  return found.ok ? found.value : null;
}
