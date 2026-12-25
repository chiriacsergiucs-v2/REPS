// Food rating adapter (Task 268, PT-520; F-104; contracts C-FO-76, C-FO-77; Question 118: taste, 1 to 5 whole stars):
// the owner's own rating of a food, read under row-level security, and one command to set it. A soft-deleted personal
// food may still have its row, so it reads as not rated.
import { query, readError, runCommand, type CommandError, overwrites } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { FoodMarkError, FoodReference } from './favourites.ts';
import type { CommandOptions, ReadError } from './index.ts';

export const RATING_VALUES = [1, 2, 3, 4, 5] as const;
export type Rating = (typeof RATING_VALUES)[number];

export interface FoodRatings {
  /** The owner's rating of the food, null when there is none. */
  getRating(input: { accountId: AccountId; reference: FoodReference }): Promise<Result<Rating | null, ReadError>>;
  setRating(
    input: { reference: FoodReference; rating: Rating },
    opts: CommandOptions,
  ): Promise<Result<{ rating: Rating }, CommandError<FoodMarkError>>>;
}

type Stored = { clientId: AccountId; rating: number; personal: { deletedAt: string | null } | null };

export const foodRatings: FoodRatings = {
  async getRating({ accountId, reference }) {
    const personal = 'personalFoodId' in reference;
    const rows = await query<Stored>(
      'food_ratings',
      'clientId:client_id,rating,personal:food_personal_foods(deletedAt:deleted_at)',
      {
        client_id: accountId,
        ...(personal
          ? { personal_food_id: reference.personalFoodId }
          : { catalog_product_id: reference.catalogProductId }),
      },
    );
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value.find((r) => r.clientId === accountId && (!personal || r.personal?.deletedAt === null));
    return ok(row ? (Number(row.rating) as Rating) : null);
  },
  setRating({ reference, rating }, opts) {
    return runCommand<{ rating: Rating }, FoodMarkError>(
      'food_set_rating',
      { p_reference: reference, p_rating: rating },
      { ...opts, overwrites: overwrites('rating', reference) },
    );
  },
};
