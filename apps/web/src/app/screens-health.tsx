// The cycle screen mounted at RT-96 (Task 365). Loaded on demand as its own route chunk (App.tsx, G-092). The trainers
// come from the consent domain here, in the shell: health does not read it.
import { useCallback, type ReactElement } from 'react';
import { civilDateAt, deviceZone } from '@reps/shared/time';
import { ok } from '@reps/shared/result';
import { CycleScreen, healthData } from '../domains/health/index.ts';
import { useLoad } from '../ui-kit/index.ts';
import { WithBack } from './BackButton.tsx';
import { NotFound } from './NotFound.tsx';
import { RouteGuard } from './RouteGuard.tsx';
import { PATHS } from './routes.ts';
import { href } from './router.tsx';
import { useServices } from './services.tsx';

function Screen(): ReactElement | null {
  const { account, now, data } = useServices();
  const [connections] = useLoad(
    useCallback(async () => {
      if (!__FEATURE_F_020__) return ok([]);
      const listed = await data.consent.listMyConnections();
      if (!listed.ok) return listed;
      return ok(
        listed.value
          .filter((c) => c.myPosition === 'client')
          .map((c) => ({ relationshipId: c.relationshipId, name: c.trainerName ?? c.trainerEmail })),
      );
    }, [data.consent]),
  );
  if (!account) return null;
  return (
    <WithBack parent={PATHS.account}>
      <CycleScreen
        data={healthData}
        accountId={account.id}
        today={civilDateAt(now(), deviceZone())}
        trainers={connections.status === 'ready' ? connections.value : null}
        privacyHref={href(PATHS.privacy)}
      />
    </WithBack>
  );
}

export function HealthRoute(): ReactElement {
  if (!__FEATURE_F_140__) return <NotFound />;
  return (
    <RouteGuard auth="signedIn" features={['F-140']}>
      <Screen />
    </RouteGuard>
  );
}
