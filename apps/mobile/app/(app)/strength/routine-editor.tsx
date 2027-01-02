// The routine editor route (F-010, Task 767): /strength/routine-editor, with `id` for one routine and without for a new one.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { FEATURE_F_018 } from '../../../src/features/feature-constants.ts';
import { RoutineEditorScreen } from '../../../src/features/strength/RoutineEditorScreen.tsx';

export default function Route() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  if (!FEATURE_F_018) return <Redirect href="/account" />;
  if (id === undefined) return <RoutineEditorScreen key="new" routineId={null} />;
  const parsed = parseUuid(id);
  return parsed.ok ? (
    <RoutineEditorScreen key={parsed.value} routineId={parsed.value} />
  ) : (
    <RoutineEditorScreen routineId={null} missing />
  );
}
