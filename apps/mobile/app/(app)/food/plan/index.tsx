// The weekly meal plan (web RT-79, F-109); closed like the web route when its feature constant is off.
import { Redirect } from 'expo-router';
import { FEATURE_F_109 } from '../../../../src/features/feature-constants.ts';
import { PlanScreen } from '../../../../src/features/food/PlanScreen.tsx';

export default function Route() {
  if (!FEATURE_F_109) return <Redirect href="/food" />;
  return <PlanScreen />;
}
