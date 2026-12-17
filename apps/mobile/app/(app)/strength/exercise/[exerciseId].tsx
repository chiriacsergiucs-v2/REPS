// The exercise history route (Task 746): /strength/exercise/:exerciseId.
import { parseUuid } from '@ritm/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { ExerciseHistoryScreen } from '../../../../src/features/strength/ExerciseHistoryScreen.tsx';
import { StrengthNotFound } from '../../../../src/features/strength/NotFound.tsx';

export default function ExerciseHistoryRoute() {
  const { exerciseId } = useLocalSearchParams<{ exerciseId: string }>();
  const id = parseUuid(exerciseId ?? '');
  return id.ok ? <ExerciseHistoryScreen exerciseId={id.value} /> : <StrengthNotFound />;
}
