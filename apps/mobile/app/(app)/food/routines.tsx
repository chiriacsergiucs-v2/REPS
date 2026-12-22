// RT-44 SCR-068 /food/routines?item=<id> (Task 896); closed while F-031 is off, as on the web.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_031 } from '../../../src/features/food/feature-constants.ts';
import { RoutineScreen } from '../../../src/features/food/RoutineScreen.tsx';

export default function Route() {
  const { item } = useLocalSearchParams<{ item?: string }>();
  const parsed = typeof item === 'string' ? parseUuid(item) : null;
  if (!(FEATURE_F_031 && FEATURE_F_017)) return <Redirect href="/food" />;
  return <RoutineScreen itemId={parsed?.ok ? parsed.value : null} />;
}
