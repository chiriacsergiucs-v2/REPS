// Gives the trainer's cycle section its adapter, so health stays out of the start chunk (D-481).
import type { ReactElement } from 'react';
import type { AccountId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { healthData, TrainerCycleSection } from '../domains/health/index.ts';

export function ClientCycle(props: { clientId: AccountId; today: CivilDate; online: boolean }): ReactElement {
  return <TrainerCycleSection data={healthData} {...props} />;
}
