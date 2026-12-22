// RT-40 SCR-064 /food/report (Task 896); closed like the web route when its feature constant is off.
import { Redirect } from 'expo-router';
import { NutritionReportScreen } from '../../../src/features/food/NutritionReportScreen.tsx';
import { FEATURE_F_017 } from '../../../src/features/food/feature-constants.ts';

export default function Route() {
  return FEATURE_F_017 ? <NutritionReportScreen /> : <Redirect href="/food" />;
}
