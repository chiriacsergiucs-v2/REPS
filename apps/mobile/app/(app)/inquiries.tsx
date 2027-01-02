// Route /inquiries (web RT-107, SCR-145). The connections and pending invitations are another domain's screens.
import { Redirect } from 'expo-router';
import { InquiriesScreen } from '../../src/features/discovery/InquiriesScreen.tsx';
import { FEATURE_F_020, FEATURE_F_076, FEATURE_F_078 } from '../../src/features/feature-constants.ts';

export default function InquiriesRoute() {
  return FEATURE_F_076 && FEATURE_F_078 ? (
    <InquiriesScreen connectionsHref="/connections" pendingHref={FEATURE_F_020 ? '/pending' : null} />
  ) : (
    <Redirect href="/account" />
  );
}
