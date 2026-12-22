// The weekly summary route (SCR-063, Task 897): /weekly.
import { Redirect } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_018 } from '../../src/features/overview/feature-constants.ts';
import { WeeklyScreen } from '../../src/features/overview/WeeklyScreen.tsx';

export default function Route() {
  return FEATURE_F_017 && FEATURE_F_018 ? <WeeklyScreen /> : <Redirect href="/account" />;
}
