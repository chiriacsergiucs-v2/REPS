// Romanian text of the meal rename section of the day view (Task 231, F-124; proposed here, for the copy review). Kept
// out of the merged `ro` table and loaded with the food route chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW1Food = {
  'food.meals.renameHeading': 'Mese',
  'food.meals.rename': 'Redenumește mesele',
  'food.meals.renameField': 'Numele mesei {n}',
  'food.meals.renameSave': 'Salvează numele',
  'food.meals.renameSaved': 'Numele meselor au fost salvate.',
  'food.meals.renameRequired': 'Scrie numele mesei.',
  'food.meals.renameTooLong': 'Numele poate avea cel mult 40 de caractere.',
  'food.meals.renameStale': 'Numele s-au schimbat între timp. Verifică-le și încearcă din nou.',
} as const satisfies Record<string, string>;

export type W1FoodKey = keyof typeof roW1Food;

/** The text of a meal key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tMeals<K extends W1FoodKey>(key: K, ...args: Params<typeof roW1Food, K>): string {
  return fill(roW1Food[key], args[0]);
}
