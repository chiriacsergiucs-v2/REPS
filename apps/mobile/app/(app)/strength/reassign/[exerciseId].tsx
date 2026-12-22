// The reassign sets route (SCR-070, Task 899): /strength/reassign/:exerciseId.
import { parseUuid } from '@reps/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { FEATURE_F_018, FEATURE_F_054 } from '../../../../src/features/overview/feature-constants.ts';
import { StrengthNotFound } from '../../../../src/features/strength/NotFound.tsx';
import { ReassignScreen } from '../../../../src/features/strength/ReassignScreen.tsx';

export default function ReassignRoute() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const id = parseUuid(exerciseId ?? '');
  return FEATURE_F_018 && FEATURE_F_054 && id.ok ? <ReassignScreen exerciseId={id.value} /> : <StrengthNotFound />;
}
