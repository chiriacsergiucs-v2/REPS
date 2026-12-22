// Route /activities (Task 900, F-126): imported activities and the preferred source.
import { Redirect } from 'expo-router';
import { FEATURE_F_126 } from '../../src/features/feature-constants.ts';
import { ActivitySourceScreen } from '../../src/features/transfer/index.ts';

export default function ActivitiesRoute() {
  return FEATURE_F_126 ? <ActivitySourceScreen /> : <Redirect href="/account" />;
}
