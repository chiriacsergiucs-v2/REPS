// Food comparison (Task 260, PT-512; F-101, C-FO-78; Question 117: calories and macronutrients per 100 g). Pure and
// exact: nothing is rounded, and a value missing on either side gives an unknown difference, never zero (BR-008).
import { addDecimals, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { CatalogProduct } from './catalog.ts';

/** The values compared, in display order. The owner changes this list to change what is compared. */
export const COMPARED_FIELDS = [
  'energyKcalPer100g',
  'proteinPer100g',
  'fatPer100g',
  'carbohydratePer100g',
] as const satisfies readonly (keyof CatalogProduct)[];

export type ComparedField = (typeof COMPARED_FIELDS)[number];

/** A food as compared: its values per 100 g, null when unknown. A catalog product is one. */
export type ComparableFood = Pick<CatalogProduct, ComparedField>;

/** `difference` is the first food's value minus the second's; null (unknown) when either value is null. */
export type FieldDifference = { field: ComparedField; difference: Decimal | null };

const MINUS_ONE = '-1' as Decimal;

export function compareFoods(first: ComparableFood, second: ComparableFood): FieldDifference[] {
  return COMPARED_FIELDS.map((field) => {
    const a = first[field];
    const b = second[field];
    return {
      field,
      difference: a === null || b === null ? null : addDecimals(a, multiplyDecimals(b, MINUS_ONE)),
    };
  });
}
