// SCR-116 Catalog search (Task 251, PT-503; F-005): a name, the products of the local catalog copy that match it, and a
// choice that opens the label form with the product's values (nothing is saved here). The search is a database read; no
// catalog provider is called from the device (EN-5, QG-08). Open Food Facts rows carry the ODbL attribution.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import {
  CATALOG_PAGE,
  CATALOG_QUERY_MAX_LENGTH,
  catalogQueryProblem,
  type CatalogProduct,
  type CatalogReads,
} from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { Button, EmptyState, LoadingState, readFailureText, TextField } from '../../../ui-kit/index.ts';
import { energyText, type FoodContext } from './shared.ts';
import './food.css';

export interface CatalogSearchScreenProps extends FoodContext {
  reads: Pick<CatalogReads, 'searchCatalog'>;
  date: CivilDate;
  /** The manual label form for the same day and meal. */
  labelPath: string;
  /** The scan screen; null while F-015 is off. */
  scanPath: string | null;
  onPick(product: CatalogProduct): void;
}

type Load =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'ready'; products: CatalogProduct[] }
  | { kind: 'error'; error: { kind: string } };

export function CatalogSearchScreen(props: CatalogSearchScreenProps): ReactElement {
  const { reads, nav, date, labelPath, scanPath, onPick } = props;
  const [query, setQuery] = useState('');
  const [problem, setProblem] = useState<ReturnType<typeof catalogQueryProblem>>(null);
  const [load, setLoad] = useState<Load>({ kind: 'idle' });
  // Only the answer of the newest search is shown.
  const newest = useRef(0);

  useEffect(() => {
    document.title = `${t('food.catalog.search.title')} · ${t('shell.wordmark')}`;
  }, []);

  const search = () => {
    const request = ++newest.current;
    const bad = catalogQueryProblem(query);
    setProblem(bad);
    if (bad) {
      setLoad({ kind: 'idle' });
      return;
    }
    setLoad({ kind: 'loading' });
    void reads.searchCatalog(query).then((found) => {
      if (request !== newest.current) return;
      setLoad(found.ok ? { kind: 'ready', products: found.value } : { kind: 'error', error: found.error });
    });
  };

  return (
    <div className="screen food">
      <button type="button" className="btn btn--text back" onClick={() => nav.back(nav.day(date))}>
        <span className="btn__label">{t('action.back')}</span>
      </button>
      <h1 tabIndex={-1} className="screen__title">
        {t('food.catalog.search.title')}
      </h1>
      <form
        className="food"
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
          {...(problem
            ? { error: t(problem === 'too_short' ? 'food.catalog.search.short' : 'food.catalog.search.manyWords') }
            : {})}
        />
        <Button variant="primary" type="submit" busy={load.kind === 'loading'}>
          {t('food.catalog.search.submit')}
        </Button>
      </form>
      {load.kind === 'loading' ? <LoadingState rows={3} /> : null}
      {load.kind === 'error' ? (
        <div>
          <p role="alert">{readFailureText(load.error)}</p>
          <Button variant="secondary" onPress={search}>
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {load.kind === 'ready' && load.products.length === 0 ? <EmptyState text={t('food.catalog.search.none')} /> : null}
      {load.kind === 'ready' && load.products.length > 0 ? (
        <>
          <ul className="food__list" aria-label={t('food.catalog.search.results')}>
            {load.products.map((product) => (
              <li key={product.id}>
                <Button variant="text" onPress={() => onPick(product)}>
                  {product.name}
                </Button>
                <span className="food__meta">
                  {[
                    product.energyKcalPer100g === null
                      ? t('food.catalog.search.noEnergy')
                      : t('food.catalog.search.perHundred', {
                          energy: energyText(product.energyKcalPer100g, 'kcal'),
                        }),
                    t(`food.catalog.source.${product.source}`),
                  ].join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          {load.products.length === CATALOG_PAGE ? (
            <p role="status">{t('food.catalog.search.more', { count: String(CATALOG_PAGE) })}</p>
          ) : null}
          {load.products.some((p) => p.source === 'open_food_facts') ? (
            <p className="food__meta">{t('food.catalog.attribution')}</p>
          ) : null}
        </>
      ) : null}
      <ul className="food__menu-items">
        {scanPath ? (
          <li>
            <a className="link" href={nav.href(scanPath)}>
              {t('food.scan.open')}
            </a>
          </li>
        ) : null}
        <li>
          <a className="link" href={nav.href(labelPath)}>
            {t('food.scan.fallback.enterLabel')}
          </a>
        </li>
      </ul>
    </div>
  );
}
