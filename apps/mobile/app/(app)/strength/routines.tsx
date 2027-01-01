// The personal routines route (F-010, Task 767): /strength/routines.
import { Redirect } from 'expo-router';
import { FEATURE_F_018 } from '../../../src/features/feature-constants.ts';
import { RoutinesScreen } from '../../../src/features/strength/RoutinesScreen.tsx';

export default function Route() {
  return FEATURE_F_018 ? <RoutinesScreen /> : <Redirect href="/account" />;
}
