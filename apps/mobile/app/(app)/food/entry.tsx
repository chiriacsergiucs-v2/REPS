// The entry detail route (Task 745; web SCR-014): /food/entry?id=<uuid>.
import { parseUuid } from '@reps/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { FoodEntryDetailScreen, MissingEntry } from '../../../src/features/food/EntryDetailScreen.tsx';

export default function FoodEntryRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const parsed = parseUuid(typeof id === 'string' ? id : '');
  return parsed.ok ? <FoodEntryDetailScreen entryId={parsed.value} /> : <MissingEntry />;
}
