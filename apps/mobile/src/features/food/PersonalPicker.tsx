import { foodPersonalFoods } from '@reps/domain-food';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText } from '@reps/ui-native';
import { useCallback, useState } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { useJournalContext } from '../journal-context.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { FoodPicker } from './FoodPicker.tsx';
import { LogAmount } from './LogServing.tsx';
import { BASIS_KEY, energyText } from './shared.ts';

export function PersonalPicker({
  accountId,
  day,
  mealSlotId,
}: {
  accountId: AccountId;
  day: CivilDate;
  mealSlotId: Uuid | null;
}) {
  const { online, zone } = useJournalContext();
  const [chosen, setChosen] = useState<string | null>(null);
  const read = useCallback(() => foodPersonalFoods.listPersonalFoods({ accountId }), [accountId]);
  const [foods, reload] = useLoad(read, { key: accountId });
  if (foods.status === 'loading') return <LoadingLine />;
  if (foods.status === 'error') return <RetryBlock error={foods.error} onRetry={reload} />;
  if (!foods.value.length) return <AppText color="muted">{t('food.personal.empty')}</AppText>;
  const food = foods.value.find((f) => f.id === chosen);
  return (
    <>
      <FoodPicker
        legend={t('food.personal.title')}
        value={chosen}
        onChange={setChosen}
        options={foods.value.map((f) => ({
          value: f.id,
          label: [
            f.name,
            t('food.personal.rowMeta', {
              energy: energyText(f.energyValue, f.energyUnit),
              basis: t(BASIS_KEY[f.basis]),
            }),
          ].join(' · '),
        }))}
      />
      {food ? (
        <LogAmount
          key={food.id}
          food={food}
          accountId={accountId}
          today={day}
          mealSlotId={mealSlotId}
          online={online}
          zone={zone}
        />
      ) : null}
    </>
  );
}
