// The native catalog search (Task 251; web: SCR-116 food/ui/CatalogSearchScreen.tsx): a name, the matching products of
// the local catalog copy, and a choice that opens the label form with the product's values. Nothing is saved here.
import { type CatalogProduct } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { BackControl, Button, Screen } from '@reps/ui-native';
import { useState } from 'react';
import { FEATURE_F_008, FEATURE_F_015, FEATURE_F_101 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { foodRoutes } from '../routes.ts';
import { CatalogSearch } from './CatalogSearch.tsx';
import { FoodEntryScreen } from './EntryScreen.tsx';
import { ScreenHeader } from './ScreenHeader.tsx';

export function CatalogSearchScreen({ date, mealSlotId }: { date: CivilDate | null; mealSlotId: Uuid | null }) {
  const { accountId, online, today } = useJournalContext();
  const [product, setProduct] = useState<CatalogProduct | null>(null);

  if (product) return <FoodEntryScreen mode="label" date={date} mealSlotId={mealSlotId} product={product} />;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <ScreenHeader title={t('food.catalog.search.title')} art="cauta-un-produs" />
      <CatalogSearch
        onPick={setProduct}
        showFavourites
        marks={FEATURE_F_008 && accountId !== null ? { accountId, online } : undefined}
      />
      {FEATURE_F_015 ? (
        <Button
          variant="secondary"
          icon="barcode"
          label={t('food.scan.open')}
          onPress={() => foodRoutes.scan(date ?? today, mealSlotId ?? undefined)}
        />
      ) : null}
      {FEATURE_F_101 ? (
        <Button
          variant="secondary"
          icon="scale"
          label={tFoodMarks('food.compare.title')}
          onPress={foodRoutes.compare}
        />
      ) : null}
      <Button
        variant="secondary"
        icon="pencil"
        label={t('food.scan.fallback.enterLabel')}
        onPress={() => foodRoutes.enterLabel(date ?? today, mealSlotId ?? undefined)}
      />
    </Screen>
  );
}
