// SCR-010, the body-weight tile: the weight the account saved in its body profile. No trend: only one value is stored.
// While reading, on a failed read or with none saved it draws nothing.
import { useCallback, type ReactElement } from 'react';
import { bodyProfileData, type BodyProfileData } from '@reps/domain-body';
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
  const [profile] = useLoad(useCallback(() => data.getProfile({ accountId }), [data, accountId]));
  if (profile.status !== 'ready' || !profile.value?.weightKg) return null;
  return (
    <StatTile
      label={tS1('today.weight')}
      value={formatDecimal(profile.value.weightKg)}
      unit={tS1('today.weight.unit')}
    />
  );
}
