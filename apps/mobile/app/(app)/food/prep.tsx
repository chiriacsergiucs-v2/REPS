// RT-85 SCR-087 /food/prep (F-114); closed like the web route when its feature constants are off.
import { Redirect } from 'expo-router';
import { FEATURE_F_017, FEATURE_F_109, FEATURE_F_114, FEATURE_F_115 } from '../../../src/features/feature-constants.ts';
import { PrepSessionScreen } from '../../../src/features/food/PrepSessionScreen.tsx';

export default function Route() {
  return FEATURE_F_114 && FEATURE_F_109 && FEATURE_F_115 && FEATURE_F_017 ? (
    <PrepSessionScreen />
  ) : (
    <Redirect href="/food" />
  );
}
