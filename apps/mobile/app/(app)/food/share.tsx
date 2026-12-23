// RT-73 SCR-114 /food/share?date=YYYY-MM-DD (Task 909); closed like the web route when its feature constants are off.
// Behind the health consent with every /food route (features/identity/journal-paths.ts).
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_137 } from '../../../src/features/feature-constants.ts';
import { StoryScreen } from '../../../src/features/food/StoryScreen.tsx';

export default function Route() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  if (!(FEATURE_F_017 && FEATURE_F_137)) return <Redirect href="/food" />;
  return <StoryScreen date={parsed?.ok ? parsed.value : null} />;
}
