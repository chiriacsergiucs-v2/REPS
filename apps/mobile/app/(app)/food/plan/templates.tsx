// Meal plan templates (web RT-135, F-144); closed like the web route when its feature constants are off.
import { Redirect } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_109, FEATURE_F_144 } from '../../../../src/features/feature-constants.ts';
import { PlanTemplatesScreen } from '../../../../src/features/food/PlanTemplatesScreen.tsx';

export default function Route() {
  if (!(FEATURE_F_017 && FEATURE_F_109 && FEATURE_F_144)) return <Redirect href="/food" />;
  return <PlanTemplatesScreen />;
}
