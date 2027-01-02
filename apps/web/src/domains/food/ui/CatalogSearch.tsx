// The body of the catalog search (Task 251), shared by the search screen, the add screen's search tab (Task 263) and the
// comparison pickers (Task 261). With `favourites` (Task 259, F-008) every result has a star and a filter lists only the
// favourite products, without a search.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tFoodExtras } from '@reps/i18n/food-extras';
import { tRunC } from '@reps/i18n/run-c';
import {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  nutriScore,
  type CatalogProduct,
  type CatalogReads,
  type FoodFavourites,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  Checkbox,
  EmptyState,
  focusFirstInvalid,
  Icon,
  LoadingState,
  readFailureText,
  recallSearch,
  rememberSearch,
  TextField,
  useLoad,
  ReadError,
} from '../../../ui-kit/index.ts';
import { FavouriteStar } from './FavouriteStar.tsx';
import { energyText } from './shared.ts';
import './food.css';

export interface CatalogFavourites {
  favourites: FoodFavourites;
  accountId: AccountId;
  online: boolean;
}

export interface CatalogSearchProps {
  reads: Pick<CatalogReads, 'searchCatalog'>;
  onPick(product: CatalogProduct): void;
  marks?: CatalogFavourites | undefined;
  /** Lists the favourite products under the form until a search is asked (the search screen). */
  showFavourites?: boolean;
  /** Keeps the last search in memory under this key, and shows it again on return. */
  memoryKey?: string;
}

type Kept = { query: string; verifiedOnly: boolean };

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; products: CatalogProduct[] }
  | { kind: 'error'; error: { kind: string } };

const NO_MARKS = async () => ({ ok: true as const, value: [] });

// The letter is in the text, so it never depends on colour. A missing grade says "unavailable", never zero (BR-008).
export function NutriScoreBadge({ product }: { product: CatalogProduct }): ReactElement {
  const score = nutriScore(product.nutriscoreGrade);
  return (
    <span className="food__badge">
      {score.kind === 'grade'
        ? tRunC('food.nutriscore.grade', { grade: score.letter })
        : tRunC('food.nutriscore.unavailable')}
    </span>
  );
}

export function CatalogSearch(props: CatalogSearchProps): ReactElement {
  const { reads, onPick, marks, memoryKey, showFavourites } = props;
  const [kept] = useState(() => (memoryKey ? recallSearch<Kept>(memoryKey) : undefined));
  const [query, setQuery] = useState(kept?.query ?? '');
  // A new object on every refusal, so the same problem twice moves the focus again.
  const [refused, setRefused] = useState<{ problem: ReturnType<typeof catalogQueryProblem> }>({ problem: null });
  const { problem } = refused;
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => focusFirstInvalid(form.current), [refused]);
  const [load, setLoad] = useState<Load>(kept ? { kind: 'loading' } : { kind: 'idle' });
  // Only the answer of the newest search is shown.
  const newest = useRef(0);
  const filterRef = useRef<HTMLDivElement>(null);
  const [onlyFavourites, setOnlyFavourites] = useState(false);
  // What this screen saved since the favourites were read: product id → marked.
  const [changed, setChanged] = useState<ReadonlyMap<string, boolean>>(new Map());
  const favourites = marks?.favourites;
  const accountId = marks?.accountId;
  const readMarks = useCallback(
    () => (favourites && accountId ? favourites.listFavourites({ accountId }) : NO_MARKS()),
    [favourites, accountId],
  );
  const [marked, reloadMarks] = useLoad(readMarks);

  const [onlyVerified, setOnlyVerified] = useState(kept?.verifiedOnly ?? false);

  const ask = useCallback(
    (terms: Kept) => {
      const request = ++newest.current;
      void reads.searchCatalog(terms.query, terms.verifiedOnly).then((found) => {
        if (request !== newest.current) return;
        setLoad(found.ok ? { kind: 'ready', products: found.value } : { kind: 'error', error: found.error });
      });
    },
    [reads],
  );
  useEffect(() => {
    if (kept) ask(kept);
  }, [kept, ask]);

  const search = (verifiedOnly = onlyVerified) => {
    const bad = catalogQueryProblem(query);
    setRefused({ problem: bad });
    if (bad) {
      newest.current += 1;
      setLoad({ kind: 'idle' });
      return;
    }
    setLoad({ kind: 'loading' });
    if (memoryKey) rememberSearch<Kept>(memoryKey, { query, verifiedOnly });
    ask({ query, verifiedOnly });
  };

  const favouriteProducts =
    marked.status === 'ready' ? marked.value.flatMap((f) => (f.product ? [f.product] : [])) : [];
  const isOn = (id: string) => changed.get(id) ?? favouriteProducts.some((p) => p.id === id);
  const shownFavourites = favouriteProducts.filter(
    (p) => isOn(p.id) && (!onlyVerified || p.verification === 'verified'),
  );
  const results = (products: ReadonlyArray<CatalogProduct>, label: string) => (
    <ul className="food__results card" aria-label={label}>
      {products.map((product) => (
        <li key={product.id}>
          <Button variant="text" onPress={() => onPick(product)}>
            {product.name}
          </Button>
          {marks && marked.status === 'ready' ? (
            <FavouriteStar
              {...marks}
              reference={{ catalogProductId: product.id }}
              name={product.name}
              on={isOn(product.id)}
              onChange={(on) => {
                setChanged((prev) => new Map(prev).set(product.id, on));
                // Under the filter the row goes away with its star: the filter takes the focus.
                if (!on && onlyFavourites) filterRef.current?.querySelector('input')?.focus();
              }}
            />
          ) : null}
          <span className="food__meta">
            {[
              product.brand,
              product.category ? tFoodExtras(`food.category.${product.category}`) : null,
              product.energyKcalPer100g === null
                ? t('food.catalog.search.noEnergy')
                : t('food.catalog.search.perHundred', { energy: energyText(product.energyKcalPer100g, 'kcal') }),
              t(`food.catalog.source.${product.source}`),
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
          {__FEATURE_F_105__ && product.verification === 'verified' ? (
            <span className="food__badge food__badge--verified">
              <Icon name="shield" />
              {t('food.catalog.verified')}
            </span>
          ) : null}
          {__FEATURE_F_100__ ? <NutriScoreBadge product={product} /> : null}
        </li>
      ))}
    </ul>
  );
  const attribution = (products: ReadonlyArray<CatalogProduct>) =>
    products.length > 0 ? <p className="food__meta food__attribution">{t('food.catalog.attribution')}</p> : null;
  const favouriteSection =
    shownFavourites.length > 0 ? (
      <>
        <h2>{tFoodMarks('food.favourite.list')}</h2>
        {results(shownFavourites, tFoodMarks('food.favourite.list'))}
        {attribution(shownFavourites)}
      </>
    ) : null;
  return (
    <>
      {/* One card: the field comes first, the filters narrow it. */}
      <form
        ref={form}
        className="card food__search"
        role="search"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (!onlyFavourites) search();
        }}
      >
        {onlyFavourites ? null : (
          <TextField
            label={t('food.catalog.search.label')}
            value={query}
            onChange={setQuery}
            maxLength={CATALOG_QUERY_MAX_LENGTH}
            search
            placeholder={t('food.catalog.search.placeholder')}
            {...(problem
              ? { error: t(problem === 'too_short' ? 'food.catalog.search.short' : 'food.catalog.search.manyWords') }
              : { hint: t('food.catalog.search.short') })}
          />
        )}
        {marks ? (
          <div ref={filterRef}>
            <Checkbox
              label={tFoodMarks('food.favourite.only')}
              checked={onlyFavourites}
              onChange={(next) => {
                setOnlyFavourites(next);
                // Reads again, so a star added from a search result is listed; this screen's own saves still win.
                if (next) reloadMarks();
              }}
            />
          </div>
        ) : null}
        {__FEATURE_F_105__ ? (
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
        {onlyFavourites ? null : (
          <Button variant="primary" type="submit" busy={load.kind === 'loading'}>
            {t('food.catalog.search.submit')}
          </Button>
        )}
      </form>
      {marks && marked.status === 'error' ? (
        <ReadError text={readFailureText(marked.error)} onRetry={reloadMarks} />
      ) : null}
      {onlyFavourites ? (
        <>
          {marked.status === 'loading' ? <LoadingState rows={3} /> : null}
          {marked.status === 'ready' && shownFavourites.length === 0 ? (
            <EmptyState announced text={tFoodMarks('food.favourite.none')} />
          ) : null}
          {favouriteSection}
        </>
      ) : (
        <>
          {/* The list's arrival is announced; "none found" and "more" announce themselves. */}
          <p role="status" className="visually-hidden">
            {load.kind === 'ready' && load.products.length > 0 ? t('food.catalog.search.results') : ''}
          </p>
          {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
          {load.kind === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={() => search()} /> : null}
          {load.kind === 'ready' && load.products.length === 0 ? (
            <EmptyState announced text={t('food.catalog.search.none')} />
          ) : null}
          {showFavourites && load.kind === 'idle' ? favouriteSection : null}
          {load.kind === 'ready' && load.products.length > 0 ? (
            <>
              <h2>{t('food.catalog.search.results')}</h2>
              {results(load.products, t('food.catalog.search.results'))}
              {load.products.length === CATALOG_PAGE ? (
                <p role="status">{t('food.catalog.search.more', { count: String(CATALOG_PAGE) })}</p>
              ) : null}
              {attribution(load.products)}
            </>
          ) : null}
        </>
      )}
    </>
  );
}
