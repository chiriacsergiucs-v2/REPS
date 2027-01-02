// Romanian text of the grocery list (Tasks 167, 173; F-118; SCR-091, drawing UI-167): every text is a drawing's but the
// unit forms marked below. Kept out of the merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves
// a build without F-118 (T-201).
import { fill, type Params } from './index.ts';

export const roFoodGrocery = {
  'food.grocery.start': 'Creează lista din…',
  'food.grocery.progress': '{count} din {total}',
  'food.grocery.complete': 'Ai cumpărat tot!',
  'food.grocery.expand': 'Arată articolele',
  'food.grocery.collapse': 'Ascunde articolele',
  'food.grocery.title': 'Cumpărături',
  'food.grocery.intro': 'Lista se face din planul săptămânii sau din jurnal.',
  'food.grocery.fromPlan': 'Din plan',
  'food.grocery.fromDiary': 'Din jurnal',
  // The chip drawn on SCR-104 (UI-180), for the recipe source UI-167 does not draw.
  'food.grocery.fromRecipe': 'Rețetă',
  'food.grocery.noLines': 'Nu am găsit ingrediente de pus pe listă.',
  'food.grocery.toBuy': 'De cumpărat',
  'food.grocery.bought': 'Deja cumpărate',
  'food.grocery.updated': 'Ai modificat {item}.',
  'food.grocery.source': 'Din rețeta {name}',
  'food.grocery.add': 'Adaugă un articol',
  'food.grocery.clear': 'Golește lista',
  'food.grocery.clearConfirm': 'Se șterg toate articolele din listă, inclusiv cele cumpărate.',
  // "bucăți" is drawn; its one and other forms are the plural rule's. "kg" and "l" are unit symbols.
  'food.grocery.pieces': 'bucăți',
  'food.grocery.pieceCount': '{n} bucată | {n} bucăți | {n} de bucăți',
  'food.grocery.kg': 'kg',
  'food.grocery.l': 'l',
  'food.grocery.notIncluded': 'Neincluse, fiindcă sunt rețete copiate fără ingrediente: {names}.',
} as const satisfies Record<string, string>;

export type FoodGroceryKey = keyof typeof roFoodGrocery;

/** The text of a grocery list key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tGrocery<K extends FoodGroceryKey>(key: K, ...args: Params<typeof roFoodGrocery, K>): string {
  return fill(roFoodGrocery[key], args[0]);
}
