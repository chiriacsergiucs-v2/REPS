// Route /trainer/[profileId] (web RT-97, SCR-122): a published profile and the inquiry form. The parameter is untrusted.
import { parseUuid } from '@reps/shared/ids';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { InquiryForm } from '../../../src/features/discovery/InquiryForm.tsx';
import { TrainerProfileScreen } from '../../../src/features/discovery/TrainerProfileScreen.tsx';
import { FEATURE_F_076, FEATURE_F_078 } from '../../../src/features/feature-constants.ts';

export default function TrainerRoute() {
  const params = useLocalSearchParams<{ profileId: string }>();
  if (!FEATURE_F_076) return <Redirect href="/account" />;
  const parsed = parseUuid(typeof params.profileId === 'string' ? params.profileId : '');
  const profileId = parsed.ok ? parsed.value : null;
  return (
    <TrainerProfileScreen key={profileId ?? ''} profileId={profileId}>
      {FEATURE_F_078 && profileId !== null ? <InquiryForm profileId={profileId} /> : null}
    </TrainerProfileScreen>
  );
}
