// SCR-116 Catalog search (Task 251, PT-503; F-005): a name, the products of the local catalog copy that match it, and a
// choice that opens the label form with the product's values (nothing is saved here). The search is a database read; no
// catalog provider is called from the device (EN-5, QG-08). Open Food Facts rows carry the ODbL attribution.
import { BackControl, HeroImage, Icon } from '../../../ui-kit/index.ts';
import { useEffect, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { CatalogProduct, CatalogReads } from '@reps/domain-food';
import type { CivilDate } from '@reps/shared/time';
import { CatalogSearch, type CatalogFavourites } from './CatalogSearch.tsx';
import type { FoodContext } from './shared.ts';
import './food.css';

export interface CatalogSearchScreenProps extends FoodContext {
  reads: Pick<CatalogReads, 'searchCatalog'>;
  date: CivilDate;
  /** The manual label form for the same day and meal. */
  labelPath: string;
  /** The scan screen; null while F-015 is off. */
  scanPath: string | null;
  /** The comparison screen (SCR-074); null while F-101 is off. */
  comparePath?: string | null | undefined;
  /** Favourite stars and filter (Task 259); undefined while F-008 is off. */
  marks?: CatalogFavourites | undefined;
  onPick(product: CatalogProduct): void;
}

export function CatalogSearchScreen(props: CatalogSearchScreenProps): ReactElement {
  const { reads, nav, date, labelPath, scanPath, comparePath, marks, onPick } = props;

  useEffect(() => {
    document.title = `${t('food.catalog.search.title')} · ${t('shell.wordmark')}`;
  }, []);

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(nav.day(date))} />
      <div className="food__search-head">
        <HeroImage art="cauta-un-produs" variant="thumb" />
        <h1 tabIndex={-1} className="screen__title">
          {t('food.catalog.search.title')}
        </h1>
      </div>
      <CatalogSearch reads={reads} onPick={onPick} marks={marks} memoryKey="catalog" showFavourites />
      <ul className="food__search-links">
        {scanPath ? (
          <li>
            <a className="link" href={nav.href(scanPath)}>
              <Icon name="barcode" />
              {t('food.scan.open')}
            </a>
          </li>
        ) : null}
        {comparePath ? (
          <li>
            <a className="link" href={nav.href(comparePath)}>
              <Icon name="scale" />
              {tFoodMarks('food.compare.title')}
            </a>
          </li>
        ) : null}
        <li>
          <a className="link" href={nav.href(labelPath)}>
            <Icon name="pencil" />
            {t('food.scan.fallback.enterLabel')}
          </a>
        </li>
      </ul>
    </div>
  );
}
