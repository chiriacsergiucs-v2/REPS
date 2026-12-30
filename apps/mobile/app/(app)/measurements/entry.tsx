// Route /measurements/entry (Task 357, F-140): add a measurement, or edit the one named by `id`.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { MeasurementEntryScreen } from '../../../src/features/body/MeasurementEntryScreen.tsx';
import { FEATURE_F_140 } from '../../../src/features/feature-constants.ts';

export default function MeasurementEntryRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!FEATURE_F_140) return <Redirect href="/account" />;
  const parsed = id === undefined ? null : parseUuid(id);
  if (parsed && !parsed.ok) return <Redirect href="/measurements" />;
  return <MeasurementEntryScreen key={id ?? 'new'} entryId={parsed ? parsed.value : null} />;
}
