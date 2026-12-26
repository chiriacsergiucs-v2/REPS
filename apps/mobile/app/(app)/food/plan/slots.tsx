// The plan generator from the meal-slot grid (web RT-88, F-112); closed like the web route when its constants are off.
import { Redirect } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_109, FEATURE_F_112 } from '../../../../src/features/feature-constants.ts';
import { PlanBuilderScreen } from '../../../../src/features/food/PlanBuilderScreen.tsx';

export default function Route() {
  if (!(FEATURE_F_017 && FEATURE_F_109 && FEATURE_F_112)) return <Redirect href="/food" />;
  return <PlanBuilderScreen variant="slots" grid />;
}
