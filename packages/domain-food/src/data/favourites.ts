// Favourite foods adapter (Task 259, PT-511; F-008; contracts C-FO-74, C-FO-75): the owner's marks read under row-level
// security, and one command to set or remove a mark. A soft-deleted personal food may still have its row, so the list
// leaves it out here.
import { query, readError, runCommand, type CommandError, overwrites } from '@reps/backend';
import type { CommonCommandError, Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CatalogProduct } from '../model/catalog.ts';
import { toCatalogProduct } from './catalog.ts';
import type { CommandOptions, ReadError } from './index.ts';

/** The food a mark points to: exactly one catalog product or one of the owner's own foods (C-FO-74). */
export type FoodReference = { catalogProductId: Uuid } | { personalFoodId: Uuid };

export type FoodMarkError = Invalid<'reference' | 'on' | 'rating'> | NotFound | CommonCommandError;

/** One mark of the owner; `product` is the catalog product when the mark points to one. */
export type Favourite = {
  catalogProductId: Uuid | null;
  personalFoodId: Uuid | null;
  taggedAt: string;
  product: CatalogProduct | null;
};

export interface FoodFavourites {
  listFavourites(input: { accountId: AccountId }): Promise<Result<Favourite[], ReadError>>;
  setFavourite(
    input: { reference: FoodReference; on: boolean },
    opts: CommandOptions,
  ): Promise<Result<{ on: boolean }, CommandError<FoodMarkError>>>;
}

type Stored = Favourite & { clientId: AccountId; personal: { deletedAt: string | null } | null };

const PRODUCT =
  'product:food_catalog_products(id,source,sourceCode:source_code,name,gtin,energyKcalPer100g:energy_kcal_per_100g::text,proteinPer100g:protein_per_100g::text,fatPer100g:fat_per_100g::text,carbohydratePer100g:carbohydrate_per_100g::text,fetchedAt:fetched_at,nutriscoreGrade:nutriscore_grade,verification,category)';
const COLUMNS = `clientId:client_id,catalogProductId:catalog_product_id,personalFoodId:personal_food_id,taggedAt:tagged_at,personal:food_personal_foods(deletedAt:deleted_at),${PRODUCT}`;

export const foodFavourites: FoodFavourites = {
  async listFavourites({ accountId }) {
    const rows = await query<Stored>('food_favourites', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter(
          (row) => row.clientId === accountId && (row.personalFoodId === null || row.personal?.deletedAt === null),
        )
        .sort((a, b) => a.taggedAt.localeCompare(b.taggedAt))
        .map(({ catalogProductId, personalFoodId, taggedAt, product }) => ({
          catalogProductId,
          personalFoodId,
          taggedAt,
          product: product ? toCatalogProduct(product) : null,
        })),
    );
  },
  setFavourite({ reference, on }, opts) {
    return runCommand<{ on: boolean }, FoodMarkError>(
      'food_set_favourite',
      { p_reference: reference, p_on: on },
      { ...opts, overwrites: overwrites('favourite', reference) },
    );
  },
};
