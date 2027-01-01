// RT-126 SCR-126 /plans: the trainer's plans (F-011).
import { Redirect } from 'expo-router';
import { PlansScreen } from '../../../src/features/coaching/plans-screen.tsx';
import { FEATURE_F_011 } from '../../../src/features/feature-constants.ts';

export default function Route() {
  return FEATURE_F_011 ? <PlansScreen /> : <Redirect href="/connections" />;
}
