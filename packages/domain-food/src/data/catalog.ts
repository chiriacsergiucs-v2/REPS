// Catalog reads (Task 250, PT-502; Task 252): `food_search_catalog` (C-FO-72) and `food_lookup_gtin` (C-FO-73) through
// the one backend door. The client never calls a catalog provider (EN-5, QG-08); an empty search is an empty list and an
// unknown code a typed `not_found`, never an exception (QG-15).
import { callFunction, readError, type ReadError } from '@reps/backend';
import { canonicalDecimal, type Decimal } from '@reps/shared/decimal';
import type { NotFound } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { CATALOG_PAGE, type CatalogExtras, type CatalogProduct } from '../model/catalog.ts';

export interface CatalogReads {
  /** Products whose name has a word starting with each word of the query, by name, at most `CATALOG_PAGE`. */
  searchCatalog(query: string, verifiedOnly?: boolean): Promise<Result<CatalogProduct[], ReadError>>;
  lookupGtin(code: string): Promise<Result<CatalogProduct, NotFound | ReadError>>;
  /** One product's vitamins, minerals and photos. */
  readProductExtras(productId: string): Promise<Result<CatalogExtras, NotFound | ReadError>>;
}

const decimal = (raw: string | null): Decimal | null => (raw === null ? null : canonicalDecimal(raw));

export function toCatalogProduct(row: CatalogProduct): CatalogProduct {
  return {
    ...row,
    energyKcalPer100g: decimal(row.energyKcalPer100g),
    proteinPer100g: decimal(row.proteinPer100g),
    fatPer100g: decimal(row.fatPer100g),
    carbohydratePer100g: decimal(row.carbohydratePer100g),
    fetchedAt: new Date(row.fetchedAt).toISOString() as Instant,
  };
}

type Body<T> = { ok: true; value: T } | { ok: false; error: { kind: string } };

const refused = (kind: string): ReadError => ({
  kind: kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed',
});

export const catalogReads: CatalogReads = {
  async searchCatalog(query, verifiedOnly = false) {
    const outcome = await callFunction('food_search_catalog', {
      p_query: query,
      p_limit: CATALOG_PAGE,
      ...(verifiedOnly ? { p_verified_only: true } : {}),
    });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body<{ products: CatalogProduct[] }>;
    return body.ok ? ok(body.value.products.map(toCatalogProduct)) : err(refused(body.error.kind));
  },
  async lookupGtin(code) {
    const outcome = await callFunction('food_lookup_gtin', { p_gtin: code });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body<CatalogProduct>;
    if (body.ok) return ok(toCatalogProduct(body.value));
    return err(body.error.kind === 'not_found' ? { kind: 'not_found' } : refused(body.error.kind));
  },
  async readProductExtras(productId) {
    const outcome = await callFunction('food_catalog_extras', { p_id: productId });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body<CatalogExtras>;
    if (body.ok) return ok(body.value);
    return err(body.error.kind === 'not_found' ? { kind: 'not_found' } : refused(body.error.kind));
  },
};
