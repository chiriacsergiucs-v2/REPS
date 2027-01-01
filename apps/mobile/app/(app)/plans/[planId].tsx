// RT-127 SCR-126 /plans/<planId>: assign one plan (F-011).
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { AssignPlanScreen } from '../../../src/features/coaching/assign-plan-screen.tsx';
import { FEATURE_F_011 } from '../../../src/features/feature-constants.ts';

export default function Route() {
  const { planId } = useLocalSearchParams<{ planId?: string }>();
  const parsed = typeof planId === 'string' ? parseUuid(planId) : null;
  if (!FEATURE_F_011 || !parsed?.ok) return <Redirect href="/connections" />;
  return <AssignPlanScreen planId={parsed.value} />;
}
