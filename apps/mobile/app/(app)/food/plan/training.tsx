// The training-aware plan (web RT-89, F-110); closed like the web route when its feature constants are off. The training
// week (strength) and the generator (food) meet only here, as in the web app layer: the schedule is only read.
import { trainingWeekOf, type TrainingWeek } from '@reps/app-core/plan';
import { backendScheduleServer } from '@reps/domain-strength';
import { ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { Redirect } from 'expo-router';
import {
  FEATURE_F_017,
  FEATURE_F_018,
  FEATURE_F_108,
  FEATURE_F_109,
  FEATURE_F_110,
  FEATURE_F_112,
} from '../../../../src/features/feature-constants.ts';
import { PlanBuilderScreen } from '../../../../src/features/food/PlanBuilderScreen.tsx';

async function readTrainingWeek(weekStart: CivilDate): Promise<Result<TrainingWeek, { readonly kind: string }>> {
  const read = await backendScheduleServer.readWeekSchedule(weekStart);
  return read.ok ? ok(trainingWeekOf(read.value.days)) : read;
}

export default function Route() {
  if (!(FEATURE_F_017 && FEATURE_F_109 && FEATURE_F_110)) return <Redirect href="/food" />;
  return (
    <PlanBuilderScreen
      variant="training"
      grid={FEATURE_F_112}
      {...(FEATURE_F_018 && FEATURE_F_108 ? { readTrainingWeek } : {})}
    />
  );
}
