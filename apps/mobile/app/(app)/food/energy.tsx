// The energy-only entry route (ADR-032, Task 708): /food/energy?date=YYYY-MM-DD.
import { parseCivilDate } from '@ritm/shared/time';
import { useLocalSearchParams } from 'expo-router';
import { FoodEntryScreen } from '../../../src/features/food/EntryScreen.tsx';

export default function FoodEnergyRoute() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  return <FoodEntryScreen mode="energy" date={parsed?.ok ? parsed.value : null} />;
}
