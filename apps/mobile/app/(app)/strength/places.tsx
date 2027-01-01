// The training places route (SCR-110, F-052): /strength/places.
import { Redirect } from 'expo-router';
import { FEATURE_F_018, FEATURE_F_052 } from '../../../src/features/feature-constants.ts';
import { PlacesScreen } from '../../../src/features/strength/PlacesScreen.tsx';

export default function Route() {
  return FEATURE_F_018 && FEATURE_F_052 ? <PlacesScreen /> : <Redirect href="/account" />;
}
