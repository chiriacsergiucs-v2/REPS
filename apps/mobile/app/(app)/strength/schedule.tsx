// The training schedule route (SCR-081, Task 899): /strength/schedule.
import { Redirect } from 'expo-router';
import { FEATURE_F_018, FEATURE_F_108 } from '../../../src/features/overview/feature-constants.ts';
import { ScheduleScreen } from '../../../src/features/strength/ScheduleScreen.tsx';

export default function Route() {
  return FEATURE_F_018 && FEATURE_F_108 ? <ScheduleScreen /> : <Redirect href="/account" />;
}
