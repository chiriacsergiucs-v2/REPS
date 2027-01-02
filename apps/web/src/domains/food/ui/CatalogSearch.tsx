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
  Card,
  Checkbox,
  EmptyState,
  focusFirstInvalid,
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
  /** Keeps the last search in memory under this key, and shows it again on return. */
  memoryKey?: string;
  /** Frames the search field and the lists in cards (Watercolor screen SCR-116); off on the shared pickers. */
  framed?: boolean;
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

export function CatalogSearch({ reads, onPick, marks, memoryKey, framed = false }: CatalogSearchProps): ReactElement {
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
    <ul className="food__list" aria-label={label}>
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
            <span className="food__badge">{t('food.catalog.verified')}</span>
          ) : null}
          {__FEATURE_F_100__ ? <NutriScoreBadge product={product} /> : null}
        </li>
      ))}
    </ul>
  );
  const frame = (title: string, node: ReactElement) => (framed ? <Card title={title}>{node}</Card> : node);
  const attribution = (products: ReadonlyArray<CatalogProduct>) =>
    products.length > 0 ? <p className="food__meta">{t('food.catalog.attribution')}</p> : null;
  return (
    <>
      {/* The field comes first; the filters narrow it. */}
      {onlyFavourites ? null : (
        <form
          ref={form}
          className={framed ? 'card food' : 'food'}
          role="search"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            search();
          }}
        >
          <TextField
            label={t('food.catalog.search.label')}
            value={query}
            onChange={setQuery}
            maxLength={CATALOG_QUERY_MAX_LENGTH}
            search
            {...(problem
              ? { error: t(problem === 'too_short' ? 'food.catalog.search.short' : 'food.catalog.search.manyWords') }
              : {})}
          />
          <Button variant="primary" type="submit" busy={load.kind === 'loading'}>
            {t('food.catalog.search.submit')}
          </Button>
        </form>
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
      {marks && marked.status === 'error' ? (
        <ReadError text={readFailureText(marked.error)} onRetry={reloadMarks} />
      ) : null}
      {onlyFavourites ? (
        <>
          {marked.status === 'loading' ? <LoadingState rows={3} /> : null}
          {marked.status === 'ready' && shownFavourites.length === 0 ? (
            <EmptyState announced text={tFoodMarks('food.favourite.none')} />
          ) : null}
          {shownFavourites.length > 0
            ? frame(tFoodMarks('food.favourite.list'), results(shownFavourites, tFoodMarks('food.favourite.list')))
            : null}
          {attribution(shownFavourites)}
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
          {load.kind === 'ready' && load.products.length > 0 ? (
            <>
              {frame(t('food.catalog.search.results'), results(load.products, t('food.catalog.search.results')))}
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
