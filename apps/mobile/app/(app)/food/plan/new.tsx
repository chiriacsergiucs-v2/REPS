// The plan generator from the goal (web RT-87, F-129); closed like the web route when its feature constants are off.
import { Redirect } from 'expo-router';
import {
  FEATURE_F_017,
  FEATURE_F_109,
  FEATURE_F_112,
  FEATURE_F_129,
} from '../../../../src/features/feature-constants.ts';
import { PlanBuilderScreen } from '../../../../src/features/food/PlanBuilderScreen.tsx';

export default function Route() {
  if (!(FEATURE_F_017 && FEATURE_F_109 && FEATURE_F_129)) return <Redirect href="/food" />;
  return <PlanBuilderScreen variant="goal" grid={FEATURE_F_112} />;
}
