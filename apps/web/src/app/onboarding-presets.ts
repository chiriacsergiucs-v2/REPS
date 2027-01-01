// The web binding of the setup wizard's writes (`@reps/app-core/onboarding-presets`): the pending-command runner and this
// build's client-home widgets.
import {
  applySetup as apply,
  type FailedId,
  type SetupOutcome,
  type SetupPlan,
} from '@reps/app-core/onboarding-presets';
import { pendingKey, runWithPending } from '@reps/backend';
import { healthData } from '@reps/domain-health';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { AppData } from './services.tsx';

const homeRegistry = async () => {
  const [home, more] = await Promise.all([
    import('./dashboard/client-home.tsx'),
    import('./dashboard/client-home-more.tsx'),
  ]);
  return [...home.CLIENT_HOME_REGISTRY, ...more.MORE_REGISTRY];
};

/** `only` limits a retry to the parts that failed. */
export const applySetup = (
  plan: SetupPlan,
  context: { accountId: AccountId; data: AppData; now: Instant },
  only?: readonly FailedId[],
): Promise<SetupOutcome> =>
  apply(
    plan,
    {
      ...context,
      runner: { pendingKey, runWithPending },
      cycle: __FEATURE_F_140__ ? healthData : undefined,
      homeRegistry,
    },
    only,
  );
