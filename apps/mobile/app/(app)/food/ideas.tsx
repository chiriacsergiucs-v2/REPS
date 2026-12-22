// RT-50 SCR-090 /food/ideas?date=YYYY-MM-DD (Task 896); closed like the web route when its feature constants are off.
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import {
  FEATURE_F_117,
  FEATURE_F_017,
  FEATURE_F_093,
  FEATURE_F_095,
} from '../../../src/features/food/feature-constants.ts';
import { MealIdeasScreen } from '../../../src/features/food/MealIdeasScreen.tsx';

export default function Route() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  if (!(FEATURE_F_117 && FEATURE_F_017 && (FEATURE_F_093 || FEATURE_F_095))) return <Redirect href="/food" />;
  return <MealIdeasScreen date={parsed?.ok ? parsed.value : null} />;
}
