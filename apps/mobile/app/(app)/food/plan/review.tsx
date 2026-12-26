// Plan review and swap (web RT-80, F-113); closed like the web route when its feature constants are off.
import { Redirect } from 'expo-router';
import { FEATURE_F_109, FEATURE_F_113 } from '../../../../src/features/feature-constants.ts';
import { PlanReviewScreen } from '../../../../src/features/food/PlanReviewScreen.tsx';

export default function Route() {
  if (!(FEATURE_F_109 && FEATURE_F_113)) return <Redirect href="/food" />;
  return <PlanReviewScreen />;
}
