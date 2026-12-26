// RT-82 SCR-091 /food/grocery; closed while F-118 is off, as on the web.
import { Redirect } from 'expo-router';
import { FEATURE_F_118 } from '../../../src/features/feature-constants.ts';
import { GroceryScreen } from '../../../src/features/food/GroceryScreen.tsx';

export default function Route() {
  return FEATURE_F_118 ? <GroceryScreen /> : <Redirect href="/food" />;
}
