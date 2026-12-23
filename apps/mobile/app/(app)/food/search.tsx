// RT-74 SCR-116 /food/search?date=YYYY-MM-DD&meal=<slot id> (Task 251); closed like the web route when its feature
// constants are off. The meal and date go into the entry form of the picked product (F-038).
import { parseUuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_005, FEATURE_F_014 } from '../../../src/features/feature-constants.ts';
import { CatalogSearchScreen } from '../../../src/features/food/CatalogSearchScreen.tsx';

export default function Route() {
  const { date, meal } = useLocalSearchParams<{ date?: string; meal?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  const slot = parseUuid(meal ?? '');
  if (!(FEATURE_F_005 && FEATURE_F_014)) return <Redirect href="/food" />;
  return <CatalogSearchScreen date={parsed?.ok ? parsed.value : null} mealSlotId={slot.ok ? slot.value : null} />;
}
