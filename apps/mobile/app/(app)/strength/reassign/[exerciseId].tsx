// The reassign sets route (SCR-070, Task 899): /strength/reassign/:exerciseId.
import { parseUuid } from '@reps/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { sessionNoteCounts } from '../../../../src/features/coaching/note-counts.ts';
import { FEATURE_F_018, FEATURE_F_054 } from '../../../../src/features/feature-constants.ts';
import { StrengthNotFound } from '../../../../src/features/strength/NotFound.tsx';
import { ReassignScreen } from '../../../../src/features/strength/ReassignScreen.tsx';

export default function ReassignRoute() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const id = parseUuid(exerciseId ?? '');
  if (!FEATURE_F_018 || !FEATURE_F_054 || !id.ok) return <StrengthNotFound />;
  return <ReassignScreen exerciseId={id.value} sessionNoteCounts={sessionNoteCounts} />;
}
