// The workouts route and tab (ADR-032, Task 708): /strength.
import { coachingData } from '@reps/domain-coaching';
import { PresetList } from '../../../src/features/dashboard/PresetList.tsx';
import { FEATURE_F_022 } from '../../../src/features/feature-constants.ts';
import { WorkoutsScreen } from '../../../src/features/strength/WorkoutsScreen.tsx';
import { endsAccess } from '../../../src/features/use-foreground.ts';

/** C-CH-13: the sessions with an unread trainer note; none once access has ended, `null` for any other failed read. */
const readUnread = async (): Promise<ReadonlySet<string> | null> => {
  const found = await coachingData.listUnreadNotes();
  if (!found.ok) return endsAccess(found.error) ? new Set() : null;
  return new Set(found.value.map((note) => note.sessionId));
};

export default function WorkoutsRoute() {
  // Training First (F-098, ADR-053), below the history; the start card is the screen's own, so the preset's is left out.
  return (
    <WorkoutsScreen
      summary={<PresetList preset="training" omit={['workout_start']} />}
      readUnread={FEATURE_F_022 ? readUnread : undefined}
    />
  );
}
