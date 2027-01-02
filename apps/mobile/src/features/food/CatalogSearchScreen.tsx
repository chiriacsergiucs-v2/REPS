import { foodMealSlots, readOrSeedMealSlots, type CatalogProduct } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { ok } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { BackControl, Button, Card, List, ListRow, ChoiceGroup, Screen } from '@reps/ui-native';
import { View } from 'react-native';
import { useCallback, useState } from 'react';
import { FEATURE_F_008, FEATURE_F_015, FEATURE_F_101, FEATURE_F_102, FEATURE_F_099 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { RecentEntries } from './RecentEntries.tsx';
import { PersonalPicker } from './PersonalPicker.tsx';
import { shortDate } from './shared.ts';
import { CatalogSearch } from './CatalogSearch.tsx';
import { FoodEntryScreen } from './EntryScreen.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';

export function CatalogSearchScreen({ date, mealSlotId }: { date: CivilDate | null; mealSlotId: Uuid | null }) {
  const { accountId, online, today } = useJournalContext();
  const [product, setProduct] = useState<CatalogProduct | null>(null);

  const day = date ?? today;
  const [source, setSource] = useState<'search' | 'recent' | 'personal'>('search');
  const read = useCallback(
    async () => (accountId ? readOrSeedMealSlots(foodMealSlots, accountId) : ok([])),
    [accountId],
  );
  const [slots] = useLoad(read, { key: mealSlotId && accountId ? accountId : null });
  const meal = slots.status === 'ready' ? slots.value.find((slot) => slot.id === mealSlotId)?.label : null;
  const options = [
    { value: 'search' as const, label: tFoodMarks('food.add.search') },
    ...(FEATURE_F_102 ? [{ value: 'recent' as const, label: tFoodMarks('food.add.recent') }] : []),
    ...(FEATURE_F_099 && accountId ? [{ value: 'personal' as const, label: t('food.personal.title') }] : []),
  ];

  if (product) return <FoodEntryScreen mode="label" date={date} mealSlotId={mealSlotId} product={product} />;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <ScreenHeader title={t('journal.addFood')} art="cauta-un-produs" />
      <Card title={[shortDate(day, today), meal].filter(Boolean).join(' · ')}>
        {FEATURE_F_015 ? (
          <Button
            icon="barcode"
            variant="secondary"
            label={t('food.scan.open')}
            onPress={() => foodRoutes.scan(day, mealSlotId ?? undefined)}
          />
        ) : null}
        {options.length > 1 ? (
          <ChoiceGroup legend={tFoodMarks('food.add.legend')} options={options} value={source} onChange={setSource} />
        ) : null}
      </Card>
      <View style={{ display: source === 'search' ? 'flex' : 'none' }}>
        <CatalogSearch
          onPick={setProduct}
          showFavourites
          marks={FEATURE_F_008 && accountId !== null ? { accountId, online } : undefined}
        />
      </View>
      {source === 'recent' ? <RecentEntries date={day} meal={mealSlotId} /> : null}
      {source === 'personal' && accountId ? (
        <Card>
          <PersonalPicker accountId={accountId} day={day} mealSlotId={mealSlotId} />
        </Card>
      ) : null}
      <List>
        <ListRow
          icon="pencil"
          title={t('food.scan.fallback.enterLabel')}
          onPress={() => foodRoutes.enterLabel(day, mealSlotId ?? undefined)}
        />
        {!mealSlotId ? <ListRow title={t('food.add.energyOnly')} onPress={() => foodRoutes.addEnergy(day)} /> : null}
        {FEATURE_F_101 ? (
          <ListRow icon="scale" title={tFoodMarks('food.compare.title')} onPress={foodRoutes.compare} />
        ) : null}
      </List>
    </Screen>
  );
}
