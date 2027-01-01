// The body-weight tile of the journal (web: routes/WeightTile.tsx): the weight saved in the body profile, without a trend
// (only one value is stored). While reading, on a failed read or with none saved it draws nothing.
import { bodyProfileData } from '@reps/domain-body';
import { formatDecimal } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import type { AccountId } from '@reps/shared/ids';
import { StatTile } from '@reps/ui-native';
import { useCallback } from 'react';
import { useLoad } from '../useLoad.ts';

export function WeightTile({ accountId }: { accountId: AccountId }) {
  const [profile] = useLoad(useCallback(() => bodyProfileData.getProfile({ accountId }), [accountId]));
  if (profile.status !== 'ready' || !profile.value?.weightKg) return null;
  return (
    <StatTile
      label={tS1('today.weight')}
      value={formatDecimal(profile.value.weightKg)}
      unit={tS1('today.weight.unit')}
    />
  );
}
