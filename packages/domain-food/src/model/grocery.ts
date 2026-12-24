// Grocery list model (Task 166, PT-227; F-118; C-FO-90 to C-FO-92). Values as the database answers them; the sums and
// the unit rule (Question 102) live in `food_build_grocery_list`, so nothing is computed on the device.
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

/** `serving` is the diary's "portions" measure; it is never counted as pieces. */
export type GroceryUnit = 'g' | 'kg' | 'ml' | 'l' | 'piece' | 'serving';

export type GroceryItem = {
  id: Uuid;
  /** Null for a diary entry saved without a name. */
  label: string | null;
  quantity: Decimal;
  unit: GroceryUnit;
  checked: boolean;
  /** The one recipe that gave the line, if one alone did. */
  recipeId: Uuid | null;
};

export type GroceryList = {
  id: Uuid;
  clientId: AccountId;
  items: GroceryItem[];
  createdAt: string;
  updatedAt: string | null;
  revision: number;
};

/** C-FO-90: only what is named changes. */
export type GrocerySave = {
  add?: { label: string; quantity: Decimal; unit: GroceryUnit; recipeId?: Uuid }[];
  removeIds?: Uuid[];
};

/** C-FO-92: the sources of a build. A range names both ends. */
export type GroceryBuild = { recipeIds?: Uuid[]; planId?: Uuid } & (
  { from: CivilDate; to: CivilDate } | { from?: undefined; to?: undefined }
);

/** A refused added line also carries its 1-based `line`. */
export type GroceryError =
  | (Invalid<
      | 'add'
      | 'removeIds'
      | 'label'
      | 'quantity'
      | 'unit'
      | 'recipeId'
      | 'itemId'
      | 'checked'
      | 'recipeIds'
      | 'planId'
      | 'from'
      | 'to'
      | 'list'
      | 'items'
    > & { line?: number })
  | (NotFound & { line?: number })
  | CommonCommandError;
