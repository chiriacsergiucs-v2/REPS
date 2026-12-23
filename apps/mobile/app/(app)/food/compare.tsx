// RT-76 SCR-074 /food/compare (Task 261); closed like the web route when its feature constants are off.
import { Redirect } from 'expo-router';
import { FEATURE_F_005, FEATURE_F_017, FEATURE_F_101 } from '../../../src/features/feature-constants.ts';
import { CompareScreen } from '../../../src/features/food/CompareScreen.tsx';

export default function Route() {
  if (!(FEATURE_F_101 && FEATURE_F_005 && FEATURE_F_017)) return <Redirect href="/food" />;
  return <CompareScreen />;
}
