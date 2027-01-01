// RT-151 SCR-137 /sharing-overview: what is shared with each trainer; closed while a feature is not selected, as on web.
import { Redirect } from 'expo-router';
import { SharingOverviewScreen } from '../../src/features/consent/SharingOverviewScreen.tsx';
import { FEATURE_F_021, FEATURE_F_064 } from '../../src/features/feature-constants.ts';

export default function Route() {
  return FEATURE_F_021 && FEATURE_F_064 ? <SharingOverviewScreen /> : <Redirect href="/connections" />;
}
