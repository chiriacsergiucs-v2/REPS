// The calendar route (Task 746): /strength/calendar, with the month in the `month` parameter (YYYY-MM); without it, the
// device's current month.
import { civilDateAt, parseCivilMonth, type CivilMonth } from '@reps/shared/time';
import { useLocalSearchParams } from 'expo-router';
import { CalendarScreen } from '../../../src/features/strength/CalendarScreen.tsx';
import { deviceZone, nowInstant } from '../../../src/features/journal-context.ts';

export default function CalendarRoute() {
  const { month } = useLocalSearchParams<{ month?: string }>();
  const parsed = parseCivilMonth(month ?? '');
  const shown: CivilMonth = parsed.ok
    ? parsed.value
    : (civilDateAt(nowInstant(), deviceZone()).slice(0, 7) as CivilMonth);
  return <CalendarScreen month={shown} />;
}
