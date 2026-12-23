// The native catalog search (Task 251; web: SCR-116 food/ui/CatalogSearchScreen.tsx): a name, the matching products of
// the local catalog copy, and a choice that opens the label form with the product's values. Nothing is saved here.
import { t } from '@reps/i18n';
import {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  catalogReads,
  type CatalogProduct,
} from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button, Screen, TextField } from '@reps/ui-native';
import { useRef, useState } from 'react';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { FoodEntryScreen } from './EntryScreen.tsx';
import { energyText } from './shared.ts';

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; products: CatalogProduct[] }
  | { kind: 'error'; error: { kind: string } };

export function CatalogSearchScreen({ date, mealSlotId }: { date: CivilDate | null; mealSlotId: Uuid | null }) {
  const { today } = useJournalContext();
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<ReturnType<typeof catalogQueryProblem>>(null);
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  const [product, setProduct] = useState<CatalogProduct | null>(null);
  // Only the answer of the newest search is shown.
  const newest = useRef(0);

  if (product) return <FoodEntryScreen mode="label" date={date} mealSlotId={mealSlotId} product={product} />;

  const search = () => {
    const request = ++newest.current;
    const bad = catalogQueryProblem(query);
    setProblem(bad);
    if (bad) {
      setLoad({ kind: 'idle' });
      return;
    }
    setLoad({ kind: 'loading' });
    void catalogReads.searchCatalog(query).then((found) => {
      if (request !== newest.current) return;
      setLoad(found.ok ? { kind: 'ready', products: found.value } : { kind: 'error', error: found.error });
    });
  };

  return (
    <Screen scroll>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title">{t('food.catalog.search.title')}</AppText>
      <TextField
        label={t('food.catalog.search.label')}
        value={query}
        onChangeText={setQuery}
        maxLength={CATALOG_QUERY_MAX_LENGTH}
        {...(problem
          ? { errorText: t(problem === 'too_short' ? 'food.catalog.search.short' : 'food.catalog.search.manyWords') }
          : {})}
      />
      <Button label={t('food.catalog.search.submit')} disabled={load.kind === 'loading'} onPress={search} />
      {load.kind === 'loading' ? <LoadingLine /> : null}
      {load.kind === 'error' ? <RetryBlock error={load.error} onRetry={search} /> : null}
      {load.kind === 'ready' && load.products.length === 0 ? (
        <AppText color="muted">{t('food.catalog.search.none')}</AppText>
      ) : null}
      {load.kind === 'ready'
        ? load.products.map((found) => (
            <Button
              key={found.id}
              variant="secondary"
              label={[
                found.name,
                found.energyKcalPer100g === null
                  ? t('food.catalog.search.noEnergy')
                  : t('food.catalog.search.perHundred', { energy: energyText(found.energyKcalPer100g, 'kcal') }),
                t(`food.catalog.source.${found.source}`),
              ].join(' · ')}
              onPress={() => setProduct(found)}
            />
          ))
        : null}
      {load.kind === 'ready' && load.products.length === CATALOG_PAGE ? (
        <AppText color="muted">{t('food.catalog.search.more', { count: String(CATALOG_PAGE) })}</AppText>
      ) : null}
      {load.kind === 'ready' && load.products.some((p) => p.source === 'open_food_facts') ? (
        <AppText variant="caption" color="muted">
          {t('food.catalog.attribution')}
        </AppText>
      ) : null}
      <Button
        variant="secondary"
        label={t('food.scan.fallback.enterLabel')}
        onPress={() => foodRoutes.addLabel(date ?? today, mealSlotId ?? undefined)}
      />
    </Screen>
  );
}
