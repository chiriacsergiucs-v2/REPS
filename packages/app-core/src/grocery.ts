// Grocery list helpers the web and the Expo app share (ADR-041; F-118).
import type { GroceryItem, GrocerySave, GroceryUnit } from '@reps/domain-food';
import { pluralText, t } from '@reps/i18n';
import { measuredAmount } from '@reps/i18n/food-keys';
import { tGrocery } from '@reps/i18n/food-grocery';
import { decimalText } from './food.ts';

export const GROCERY_UNITS: ReadonlyArray<GroceryUnit> = ['g', 'kg', 'ml', 'l', 'piece'];

export const groceryUnitLabel = (unit: GroceryUnit): string =>
  unit === 'g'
    ? t('food.measure.g')
    : unit === 'ml'
      ? t('food.measure.ml')
      : unit === 'piece'
        ? tGrocery('food.grocery.pieces')
        : tGrocery(unit === 'kg' ? 'food.grocery.kg' : 'food.grocery.l');

/** The quantity with its unit, e.g. "600 g", "4 bucăți". */
export function groceryQuantityText({ quantity, unit }: GroceryItem): string {
  const amount = decimalText(quantity);
  switch (unit) {
    case 'piece':
      return pluralText(tGrocery('food.grocery.pieceCount', { n: amount }), Number(quantity));
    case 'serving':
      return measuredAmount(amount, Number(quantity), 'serving');
    case 'g':
      return `${amount} ${t('food.measure.g')}`;
    case 'ml':
      return `${amount} ${t('food.measure.ml')}`;
    case 'kg':
      return `${amount} ${tGrocery('food.grocery.kg')}`;
    case 'l':
      return `${amount} ${tGrocery('food.grocery.l')}`;
  }
}

// A replacement starts unchecked. Only offer it for outstanding items.
export function groceryLineSave(
  item: GroceryItem | null,
  line: Pick<GroceryItem, 'quantity' | 'unit'> & { label: string },
): GrocerySave | null {
  if (!item) return { add: [line] };
  if (item.checked) return null;
  return { removeIds: [item.id], add: [item.recipeId ? { ...line, recipeId: item.recipeId } : line] };
}
