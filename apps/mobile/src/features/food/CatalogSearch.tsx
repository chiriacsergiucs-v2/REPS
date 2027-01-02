// The body of the native catalog search (Task 251), shared by the search screen, the add screen's search tab (Task 263)
// and the comparison pickers (Task 261). With `marks` (Task 259, F-008) every result has a star and a filter lists only
// the favourite products, without a search.
import {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  catalogReads,
  foodFavourites,
  nutriScore,
  type CatalogProduct,
} from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { tRunC } from '@reps/i18n/run-c';
import type { AccountId } from '@reps/shared/ids';
import { AppText, Button, Card, Checkbox, TextField } from '@reps/ui-native';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { FEATURE_F_100, FEATURE_F_105 } from '../feature-constants.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { FavouriteStar } from './FavouriteStar.tsx';
import { energyText } from './shared.ts';

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; products: CatalogProduct[] }
  | { kind: 'error'; error: { kind: string } };

export type CatalogMarks = { accountId: AccountId; online: boolean };

const NO_MARKS = async () => ({ ok: true as const, value: [] });

export function CatalogSearch({
  onPick,
  marks,
  framed = false,
}: {
  onPick: (product: CatalogProduct) => void;
  marks?: CatalogMarks | undefined;
  /** Frames the lists in cards (Watercolor screen SCR-116); off on the shared pickers. */
  framed?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<ReturnType<typeof catalogQueryProblem>>(null);
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  // Only the answer of the newest search is shown.
  const newest = useRef(0);
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  // What this screen saved since the favourites were read: product id → marked.
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(new Map());
  const accountId = marks?.accountId;
  const readMarks = useCallback(
    () => (accountId ? foodFavourites.listFavourites({ accountId }) : NO_MARKS()),
    [accountId],
  );
  const [marked, reloadMarks] = useLoad(readMarks);

  const [onlyVerified, setOnlyVerified] = useState(false);

  const search = (verifiedOnly = onlyVerified) => {
    const request = ++newest.current;
    const bad = catalogQueryProblem(query);
    setProblem(bad);
    if (bad) {
      setLoad({ kind: 'idle' });
      return;
    }
    setLoad({ kind: 'loading' });
    void catalogReads.searchCatalog(query, verifiedOnly).then((found) => {
      if (request !== newest.current) return;
      setLoad(found.ok ? { kind: 'ready', products: found.value } : { kind: 'error', error: found.error });
      // The list arrives under the button: a screen reader is told which of the two it is.
      if (found.ok) {
        AccessibilityInfo.announceForAccessibility(
          t(found.value.length === 0 ? 'food.catalog.search.none' : 'food.catalog.search.results'),
        );
      }
    });
  };

  const favouriteProducts =
    marked.status === 'ready' ? marked.value.flatMap((f) => (f.product ? [f.product] : [])) : [];
  const isOn = (id: string) => changed.get(id) ?? favouriteProducts.some((p) => p.id === id);
  const shownFavourites = favouriteProducts.filter(
    (p) => isOn(p.id) && (!onlyVerified || p.verification === 'verified'),
  );

  const results = (products: ReadonlyArray<CatalogProduct>) =>
    products.map((found) => (
      // The key keeps each product's star with its product.
      <Result
        key={found.id}
        product={found}
        onPick={onPick}
        star={
          marks && marked.status === 'ready' ? (
            <FavouriteStar
              {...marks}
              reference={{ catalogProductId: found.id }}
              name={found.name}
              on={isOn(found.id)}
              onChange={(on) => setChanged((prev) => new Map(prev).set(found.id, on))}
            />
          ) : null
        }
      />
    ));
  const frame = (title: string, node: ReactNode) => (framed ? <Card title={title}>{node}</Card> : node);
  const attribution = (products: ReadonlyArray<CatalogProduct>) =>
    products.length > 0 ? (
      <AppText variant="caption" color="muted">
        {t('food.catalog.attribution')}
      </AppText>
    ) : null;

  return (
    <>
      {marks ? (
        <Checkbox
          label={tFoodMarks('food.favourite.only')}
          checked={onlyFavourites}
          onChange={(next) => {
            setOnlyFavourites(next);
            // Reads again, so a star added from a search result is listed; this screen's own saves still win.
            if (next) reloadMarks();
          }}
        />
      ) : null}
      {FEATURE_F_105 ? (
        <Checkbox
          label={t('food.catalog.verifiedOnly')}
          checked={onlyVerified}
          onChange={(next) => {
            setOnlyVerified(next);
            // A shown or pending answer is asked again with the new filter.
            if (load.kind !== 'idle') search(next);
          }}
        />
      ) : null}
      {marks && marked.status === 'error' ? <RetryBlock error={marked.error} onRetry={reloadMarks} /> : null}
      {onlyFavourites ? (
        <>
          {marked.status === 'loading' ? <LoadingLine /> : null}
          {marked.status === 'ready' && shownFavourites.length === 0 ? (
            <AppText color="muted">{tFoodMarks('food.favourite.none')}</AppText>
          ) : null}
          {frame(tFoodMarks('food.favourite.list'), results(shownFavourites))}
          {attribution(shownFavourites)}
        </>
      ) : (
        <>
          <TextField
            label={t('food.catalog.search.label')}
            value={query}
            onChangeText={setQuery}
            maxLength={CATALOG_QUERY_MAX_LENGTH}
            returnKeyType="search"
            onSubmitEditing={() => {
              if (load.kind !== 'loading') search();
            }}
            {...(problem
              ? {
                  errorText: t(problem === 'too_short' ? 'food.catalog.search.short' : 'food.catalog.search.manyWords'),
                }
              : {})}
          />
          <Button label={t('food.catalog.search.submit')} disabled={load.kind === 'loading'} onPress={() => search()} />
          {load.kind === 'loading' ? <LoadingLine /> : null}
          {load.kind === 'error' ? <RetryBlock error={load.error} onRetry={() => search()} /> : null}
          {load.kind === 'ready' && load.products.length === 0 ? (
            <AppText color="muted">{t('food.catalog.search.none')}</AppText>
          ) : null}
          {load.kind === 'ready' ? frame(t('food.catalog.search.results'), results(load.products)) : null}
          {load.kind === 'ready' && load.products.length === CATALOG_PAGE ? (
            <AppText color="muted">{t('food.catalog.search.more', { count: String(CATALOG_PAGE) })}</AppText>
          ) : null}
          {load.kind === 'ready' ? attribution(load.products) : null}
        </>
      )}
    </>
  );
}

function Result({
  product,
  onPick,
  star,
}: {
  product: CatalogProduct;
  onPick: (product: CatalogProduct) => void;
  star: ReactNode;
}) {
  const score = nutriScore(product.nutriscoreGrade);
  return (
    <>
      <Button
        variant="secondary"
        label={[
          product.name,
          ...(product.brand ? [product.brand] : []),
          ...(product.category ? [tFoodExtras(`food.category.${product.category}`)] : []),
          product.energyKcalPer100g === null
            ? t('food.catalog.search.noEnergy')
            : t('food.catalog.search.perHundred', { energy: energyText(product.energyKcalPer100g, 'kcal') }),
          t(`food.catalog.source.${product.source}`),
          ...(FEATURE_F_105 && product.verification === 'verified' ? [t('food.catalog.verified')] : []),
          // A missing grade says "unavailable", never zero (BR-008).
          ...(FEATURE_F_100
            ? [
                score.kind === 'grade'
                  ? tRunC('food.nutriscore.grade', { grade: score.letter })
                  : tRunC('food.nutriscore.unavailable'),
              ]
            : []),
        ].join(' · ')}
        onPress={() => onPick(product)}
      />
      {star}
    </>
  );
}
