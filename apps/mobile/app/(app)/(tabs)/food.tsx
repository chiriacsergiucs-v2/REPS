// The food day route and tab (ADR-032, Task 708): /food, optionally ?date=YYYY-MM-DD.
import { parseCivilDate } from '@ritm/shared/time';
import { useLocalSearchParams } from 'expo-router';
import { FoodDayScreen } from '../../../src/features/food/DayScreen.tsx';
import { foodRoutes } from '../../../src/features/routes.ts';

export default function FoodDayRoute() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  return <FoodDayScreen date={parsed?.ok ? parsed.value : null} onDate={foodRoutes.setDay} />;
}
