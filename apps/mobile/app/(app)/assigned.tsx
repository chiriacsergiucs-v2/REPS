// RT-128 SCR-126 /assigned: the client's assigned workouts (F-011).
import { Redirect } from 'expo-router';
import { AssignedScreen } from '../../src/features/coaching/assigned-screen.tsx';
import { FEATURE_F_011 } from '../../src/features/feature-constants.ts';

export default function Route() {
  return FEATURE_F_011 ? <AssignedScreen /> : <Redirect href="/connections" />;
}
