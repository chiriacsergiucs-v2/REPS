// RT-75 SCR-071 /food/scan?date=YYYY-MM-DD&meal=<slot id> (F-015); closed like the web route when its feature constants are
// off. The meal and date go into the entry form of the scanned product (F-038).
import { parseUuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_005, FEATURE_F_014, FEATURE_F_015 } from '../../../src/features/feature-constants.ts';
import { ScanScreen } from '../../../src/features/food/ScanScreen.tsx';

export default function Route() {
  const { date, meal } = useLocalSearchParams<{ date?: string; meal?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  const slot = parseUuid(meal ?? '');
  if (!(FEATURE_F_015 && FEATURE_F_005 && FEATURE_F_014)) return <Redirect href="/food" />;
  return <ScanScreen date={parsed?.ok ? parsed.value : null} mealSlotId={slot.ok ? slot.value : null} />;
}
