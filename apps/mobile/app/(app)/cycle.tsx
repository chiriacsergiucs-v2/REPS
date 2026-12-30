// The cycle route (RT-98, Task 365): /cycle. The trainers come from the consent domain here: health does not read it.
import { consentData } from '@reps/domain-consent';
import { healthData } from '@reps/domain-health';
import { ok } from '@reps/shared/result';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { Redirect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { FEATURE_F_020, FEATURE_F_140 } from '../../src/features/feature-constants.ts';
import { CycleScreen } from '../../src/features/health/index.ts';
import { nowInstant } from '../../src/features/journal-context.ts';
import { PRIVACY_HREF } from '../../src/features/routes.ts';
import { settingsBack } from '../../src/features/settings/back.ts';
import { useAccountGuard } from '../../src/features/ui.tsx';
import { useLoad } from '../../src/features/useLoad.ts';

export default function Route() {
  return FEATURE_F_140 ? <Cycle /> : <Redirect href="/account" />;
}

function Cycle() {
  const guard = useAccountGuard();
  const router = useRouter();
  const [connections] = useLoad(
    useCallback(async () => {
      if (!FEATURE_F_020) return ok([]);
      const listed = await consentData.listMyConnections();
      if (!listed.ok) return listed;
      return ok(
        listed.value
          .filter((c) => c.myPosition === 'client')
          .map((c) => ({ relationshipId: c.relationshipId, name: c.trainerName ?? c.trainerEmail })),
      );
    }, []),
  );
  if ('redirect' in guard) return guard.redirect;
  return (
    <CycleScreen
      data={healthData}
      accountId={guard.accountId}
      today={civilDateAt(nowInstant(), deviceZone())}
      trainers={connections.status === 'ready' ? connections.value : null}
      onBack={settingsBack}
      onPrivacy={() => router.push(PRIVACY_HREF)}
    />
  );
}
