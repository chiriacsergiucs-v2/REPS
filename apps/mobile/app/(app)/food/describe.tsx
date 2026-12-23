// SCR-117 /food/describe?date=YYYY-MM-DD&meal=<slot id> (Task 265); closed like the web route when its feature constants
// are off. The description is never a route parameter (QG-05).
import { parseUuid } from '@reps/shared/ids';
import { parseCivilDate } from '@reps/shared/time';
import { Redirect, useLocalSearchParams } from 'expo-router';
import {
  FEATURE_F_005,
  FEATURE_F_014,
  FEATURE_F_017,
  FEATURE_F_038,
  FEATURE_F_043,
} from '../../../src/features/feature-constants.ts';
import { DescribeMealScreen } from '../../../src/features/food/DescribeMealScreen.tsx';

export default function Route() {
  const { date, meal } = useLocalSearchParams<{ date?: string; meal?: string }>();
  const parsed = typeof date === 'string' ? parseCivilDate(date) : null;
  const slot = parseUuid(meal ?? '');
  if (!(FEATURE_F_043 && FEATURE_F_005 && FEATURE_F_014 && FEATURE_F_017)) return <Redirect href="/food" />;
  return (
    <DescribeMealScreen
      date={parsed?.ok ? parsed.value : null}
      mealSlotId={FEATURE_F_038 && slot.ok ? slot.value : null}
    />
  );
}
