// Romanian text of the favourites, the comparison, the add-entry tabs and the rating (Tasks 259, 261, 263, 268; F-008,
// F-101, F-102, F-104; proposed here, for the copy review). Kept out of the merged `ro` table and loaded with the food
// chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roFoodMarks = {
  'food.favourite.add': 'Adaugă la favorite: {name}',
  'food.favourite.remove': 'Scoate din favorite: {name}',
  'food.favourite.only': 'Doar favorite',
  'food.favourite.list': 'Produse favorite',
  'food.favourite.none': 'Nu ai produse favorite.',
  'food.compare.title': 'Compară alimente',
  'food.compare.hint': 'Două alimente, aceeași cantitate.',
  'food.compare.per100g': 'Pentru 100 g',
  'food.compare.food': 'Aliment',
  'food.compare.notChosen': 'Neales',
  'food.compare.chooseFirst': 'Alege primul aliment',
  'food.compare.chooseSecond': 'Alege al doilea aliment',
  'food.compare.changeFirst': 'Schimbă primul',
  'food.compare.changeSecond': 'Schimbă al doilea',
  'food.compare.own': 'Alimentele tale cu valori la 100 g',
  'food.compare.ownNone': 'Niciun aliment propriu cu valori la 100 g.',
  'food.compare.energy': 'Energie',
  'food.compare.protein': 'Proteine',
  'food.compare.fat': 'Grăsimi',
  'food.compare.carbs': 'Carbohidrați',
  'food.compare.kcal': '{amount} kcal',
  'food.compare.grams': '{amount} g',
  'food.add.legend': 'Cum adaugi',
  'food.add.search': 'Caută',
  'food.add.recent': 'Recente',
  'food.add.manual': 'Manual',
  'food.add.favorite': 'Favorite',
  'food.add.own': 'Create',
  'food.add.quick': 'Sugestii rapide',
  'food.add.searchBar': 'Caută aliment sau marcă…',
  'food.add.selectedFor': 'Selectat pentru {meal}',
  'food.detail.overline': 'Jurnal alimentar',
  'food.detail.nutrition': 'Detalii nutriționale',
  'food.form.verify': 'Verifică valorile cu eticheta produsului înainte de a salva.',
  'food.form.auto': 'Calculat automat',
  'food.add.recentList': 'Intrări recente',
  'food.add.recentNone': 'Nu ai încă intrări salvate.',
  'food.rating.label': 'Nota ta pentru gust',
  'food.rating.hint': 'Nota o vezi doar tu.',
  'food.rating.value': '{value} din 5',
  'food.rating.saved': 'Nota a fost salvată.',
} as const satisfies Record<string, string>;

export type FoodMarksKey = keyof typeof roFoodMarks;

/** The text of a key of this table; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tFoodMarks<K extends FoodMarksKey>(key: K, ...args: Params<typeof roFoodMarks, K>): string {
  return fill(roFoodMarks[key], args[0]);
}
