// The repeat route (Task 745; web: the repeat dialog of SCR-014): /food/repeat?id=<uuid>.
import { parseUuid } from '@reps/shared/ids';
import { useLocalSearchParams } from 'expo-router';
import { MissingEntry } from '../../../src/features/food/EntryDetailScreen.tsx';
import { RepeatEntryScreen } from '../../../src/features/food/RepeatEntryScreen.tsx';

export default function FoodRepeatRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const parsed = parseUuid(typeof id === 'string' ? id : '');
  return parsed.ok ? <RepeatEntryScreen entryId={parsed.value} /> : <MissingEntry />;
}
