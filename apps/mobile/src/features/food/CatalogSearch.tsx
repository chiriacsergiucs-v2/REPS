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
import { AppText, Button, Chip, List, ListRow, Surface, TextField, useTheme } from '@reps/ui-native';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View } from 'react-native';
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
  showFavourites = false,
}: {
  onPick: (product: CatalogProduct) => void;
  marks?: CatalogMarks | undefined;
  /** Lists the favourite products under the card until a search is asked (the search screen). */
  showFavourites?: boolean;
}) {
  const theme = useTheme();
  const [limit, setLimit] = useState(10);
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
    setLimit(10);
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

  const results = (products: ReadonlyArray<CatalogProduct>) => (
    <>
      <List>
        {products.slice(0, limit).map((found) => (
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
        ))}
      </List>
      {products.length > limit ? (
        <Button variant="secondary" label={t('action.showMore')} onPress={() => setLimit(limit + 10)} />
      ) : null}
    </>
  );
  const attribution = (products: ReadonlyArray<CatalogProduct>) =>
    products.length > 0 ? (
      <AppText variant="caption" color="muted">
        {t('food.catalog.attribution')}
      </AppText>
    ) : null;

  const heading = (text: string) => (
    <AppText accessibilityRole="header" weight="700">
      {text}
    </AppText>
  );
  const favouriteSection =
    shownFavourites.length > 0 ? (
      <>
        {heading(tFoodMarks('food.favourite.list'))}
        {results(shownFavourites)}
        {attribution(shownFavourites)}
      </>
    ) : null;

  return (
    <>
      {/* One card: the field comes first, the filters narrow it. */}
      <Surface style={{ gap: theme.spacing.space2, padding: theme.spacing.space4 }}>
        {onlyFavourites ? null : (
          <TextField
            label={t('food.catalog.search.label')}
            placeholder={t('food.catalog.search.placeholder')}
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
              : { hint: t('food.catalog.search.short') })}
          />
        )}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
          {marks ? (
            <Chip
              text={tFoodMarks('food.favourite.only')}
              selected={onlyFavourites}
              onPress={() => {
                const next = !onlyFavourites;
                setLimit(10);
                setOnlyFavourites(next);
                // Reads again, so a star added from a search result is listed; this screen's own saves still win.
                if (next) reloadMarks();
              }}
            />
          ) : null}
          {FEATURE_F_105 ? (
            <Chip
              text={t('food.catalog.verifiedOnly')}
              selected={onlyVerified}
              onPress={() => {
                const next = !onlyVerified;
                setOnlyVerified(next);
                // A shown or pending answer is asked again with the new filter.
                if (load.kind !== 'idle') search(next);
              }}
            />
          ) : null}
        </View>
        {onlyFavourites ? null : (
          <Button
            icon="search"
            label={t('food.catalog.search.submit')}
            disabled={load.kind === 'loading'}
            onPress={() => search()}
          />
        )}
      </Surface>
      {marks && marked.status === 'error' ? <RetryBlock error={marked.error} onRetry={reloadMarks} /> : null}
      {onlyFavourites ? (
        <>
          {marked.status === 'loading' ? <LoadingLine /> : null}
          {marked.status === 'ready' && shownFavourites.length === 0 ? (
            <AppText color="muted">{tFoodMarks('food.favourite.none')}</AppText>
          ) : null}
          {favouriteSection}
        </>
      ) : (
        <>
          {showFavourites && load.kind === 'idle' ? favouriteSection : null}
          {load.kind === 'loading' ? <LoadingLine /> : null}
          {load.kind === 'error' ? <RetryBlock error={load.error} onRetry={() => search()} /> : null}
          {load.kind === 'ready' && load.products.length === 0 ? (
            <AppText color="muted">{t('food.catalog.search.none')}</AppText>
          ) : null}
          {load.kind === 'ready' && load.products.length > 0 ? heading(t('food.catalog.search.results')) : null}
          {load.kind === 'ready' ? results(load.products) : null}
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
    <ListRow
      title={product.name}
      trailing={star}
      subtitle={[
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
  );
}
