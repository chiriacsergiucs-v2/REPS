// RT-77 SCR-098 /food/trends (F-125); closed like the web route when its feature constant is off.
import { Redirect } from 'expo-router';
import { FEATURE_F_125 } from '../../../src/features/feature-constants.ts';
import { TrendsScreen } from '../../../src/features/food/TrendsScreen.tsx';

export default function Route() {
  return FEATURE_F_125 ? <TrendsScreen /> : <Redirect href="/food" />;
}
