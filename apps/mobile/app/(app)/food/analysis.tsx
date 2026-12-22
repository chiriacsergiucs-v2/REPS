// RT-43 SCR-067 /food/analysis (Task 896); closed like the web route when its feature constant is off.
import { Redirect } from 'expo-router';
import { AnalysisScreen } from '../../../src/features/food/AnalysisScreen.tsx';
import { FEATURE_F_017, FEATURE_F_094 } from '../../../src/features/food/feature-constants.ts';

export default function Route() {
  return FEATURE_F_017 && FEATURE_F_094 ? <AnalysisScreen /> : <Redirect href="/food" />;
}
