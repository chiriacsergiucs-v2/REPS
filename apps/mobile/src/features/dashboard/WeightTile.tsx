// The body-weight tile of the journal (web: routes/WeightTile.tsx): the newest saved weight, with the change against a
// week ago once one is that old. While reading, on a failed read or with none saved it draws nothing.
import { weightTileTrend } from '@reps/app-core/today-tiles';
import { bodyProfileData, weightTrend } from '@reps/domain-body';
import { formatDecimal } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import type { AccountId } from '@reps/shared/ids';
import { StatTile } from '@reps/ui-native';
import { View } from 'react-native';
import { useCallback } from 'react';
import { useLoad } from '../useLoad.ts';

export function WeightTile({ accountId }: { accountId: AccountId }) {
  const [weights] = useLoad(useCallback(() => bodyProfileData.listWeights({ accountId }), [accountId]));
  if (weights.status !== 'ready') return null;
  const shown = weightTrend(weights.value);
  if (!shown) return null;
  const trend = weightTileTrend(shown.latest.weightKg, shown.previous);
  return (
    <View style={{ flexGrow: 1, flexBasis: 140 }}>
      <StatTile
        label={tS1('today.weight')}
        value={formatDecimal(shown.latest.weightKg)}
        unit={tS1('today.weight.unit')}
        {...(trend ? { trend } : {})}
      />
    </View>
  );
}
