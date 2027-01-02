// Romanian text of the meal section of the day view (Tasks 231, 1078, F-124; proposed here, for the copy review). Kept
// out of the merged `ro` table and loaded with the food route chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW1Food = {
  'food.meals.renameHeading': 'Mese',
  'food.meals.rename': 'Editează mesele',
  'food.meals.renameField': 'Numele mesei {n}',
  'food.meals.renameSave': 'Salvează mesele',
  'food.meals.renameSaved': 'Mesele au fost salvate.',
  'food.meals.renameRequired': 'Scrie numele mesei.',
  'food.meals.renameTooLong': 'Numele poate avea cel mult 40 de caractere.',
  'food.meals.renameStale': 'Mesele s-au schimbat între timp. Modificările tale nu au fost salvate. Fă-le din nou.',
  'food.meals.orderHint': 'Jurnalul arată mesele în ordinea de aici, iar șabloanele de plan țin cont de ea.',
  'food.meals.add': 'Adaugă o masă',
  'food.meals.tooMany': 'Poți avea cel mult 50 de mese.',
  'food.meals.moveUp': 'Mută mai sus',
  'food.meals.moveDown': 'Mută mai jos',
  'food.meals.remove': 'Elimină',
  'food.meals.named': '{action}: masa {n}',
  'food.meals.moved': 'Masa {from} este acum pe locul {to} din {total}.',
  'food.meals.removeTitle': 'Ștergi din mesele tale {names}?',
  'food.meals.removeBody':
    'Ce ai notat acolo rămâne în jurnal și în planuri, la „Fără masă”. Obiectivul setat pentru masă se șterge.',
  'food.meals.removeConfirm': 'Șterge și salvează',
} as const satisfies Record<string, string>;

export type W1FoodKey = keyof typeof roW1Food;

/** The text of a meal key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tMeals<K extends W1FoodKey>(key: K, ...args: Params<typeof roW1Food, K>): string {
  return fill(roW1Food[key], args[0]);
}
