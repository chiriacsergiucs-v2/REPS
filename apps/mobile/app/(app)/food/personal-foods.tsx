// RT-49 SCR-072 /food/personal-foods (Task 896); closed like the web route when its feature constant is off.
import { Redirect } from 'expo-router';
import { PersonalFoodsScreen } from '../../../src/features/food/PersonalFoodsScreen.tsx';
import { FEATURE_F_099 } from '../../../src/features/food/feature-constants.ts';

export default function Route() {
  return FEATURE_F_099 ? <PersonalFoodsScreen /> : <Redirect href="/food" />;
}
