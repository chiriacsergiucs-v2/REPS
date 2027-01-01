// The label entry route (ADR-032, Task 708, Task 745): /food/label?date=YYYY-MM-DD to add; &meal=<slot id> starts from a meal (F-038); ?edit=<id> edits an entry (an
// energy-only one opens the energy form); ?copy=<id> copies it to today (F-032); ?replace=<id>&date= replaces an
// energy-only entry with label values (F-033). An id that is not a uuid is "not found".
import { parseUuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { useLocalSearchParams } from 'expo-router';
import { FoodEntryScreen, type EntrySource } from '../../../src/features/food/EntryScreen.tsx';
import { MissingEntry } from '../../../src/features/food/EntryDetailScreen.tsx';

export default function FoodLabelRoute() {
  const params = useLocalSearchParams<{
    date?: string;
    edit?: string;
    copy?: string;
    replace?: string;
    meal?: string;
    tab?: string;
  }>();
  const parsed = typeof params.date === 'string' ? parseCivilDate(params.date) : null;
  const date = parsed?.ok ? parsed.value : null;
  const kinds = (['edit', 'copy', 'replace'] as const).filter((kind) => typeof params[kind] === 'string');
  const kind = kinds[0];
  const meal = parseUuid(params.meal ?? '');
  if (kind === undefined) {
    const mealId = meal.ok ? meal.value : null;
    return <FoodEntryScreen mode="label" date={date} mealSlotId={mealId} manual={params.tab === 'manual'} />;
  }
  const id = parseUuid(params[kind] ?? '');
  if (!id.ok) return <MissingEntry />;
  const source: EntrySource = { kind, id: id.value };
  // A copy from the add screen's recent tab keeps that screen's meal.
  const mealSlotId = kind === 'copy' && meal.ok ? meal.value : null;
  return <FoodEntryScreen mode="label" date={date} source={source} mealSlotId={mealSlotId} />;
}
