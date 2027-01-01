// SCR-010, the body-weight tile: the newest saved weight, with the change against a week ago once one is that old.
// While reading, on a failed read or with none saved it draws nothing.
import { useCallback, type ReactElement } from 'react';
import { weightTileTrend } from '@reps/app-core/today-tiles';
import { bodyProfileData, weightTrend, type BodyProfileData } from '@reps/domain-body';
import { formatDecimal } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import type { AccountId } from '@reps/shared/ids';
import { StatTile, useLoad } from '../../ui-kit/index.ts';
import { useServices } from '../services.tsx';

export function WeightTile({ data = bodyProfileData }: { data?: BodyProfileData }): ReactElement | null {
  const { account } = useServices();
  return account ? <Tile key={account.id} accountId={account.id} data={data} /> : null;
}

function Tile({ accountId, data }: { accountId: AccountId; data: BodyProfileData }): ReactElement | null {
  const { now } = useServices();
  const [weights] = useLoad(useCallback(() => data.listWeights({ accountId }), [data, accountId]));
  if (weights.status !== 'ready') return null;
  const shown = weightTrend(weights.value, new Date(now()));
  if (!shown) return null;
  const trend = weightTileTrend(shown.latest.weightKg, shown.previous?.weightKg);
  return (
    <StatTile
      label={tS1('today.weight')}
      value={formatDecimal(shown.latest.weightKg)}
      unit={tS1('today.weight.unit')}
      {...(trend ? { trend } : {})}
    />
  );
}
