// RT-42 SCR-066 /food/meals?date=YYYY-MM-DD (Task 896); closed like the web route when its feature constants are off.
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_017 } from '../../../src/features/food/feature-constants.ts';
import { SavedMealScreen } from '../../../src/features/food/SavedMealScreen.tsx';

export default function Route() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  if (!FEATURE_F_017) return <Redirect href="/food" />;
  return <SavedMealScreen date={parsed?.ok ? parsed.value : null} />;
}
