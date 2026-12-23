// Romanian text of the describe-meal screen (Task 265, F-043; proposed here, for the copy review). Kept out of the merged
// `ro` table and loaded with the food chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roDescribe = {
  'food.describe.title': 'Descrie masa',
  'food.describe.open': 'Descrie masa în cuvinte',
  'food.describe.label': 'Ce ai mâncat?',
  'food.describe.hint': 'Cuvintele sunt căutate în lista de produse. Nimic nu se salvează până nu confirmi.',
  'food.describe.submit': 'Propune produse',
  'food.describe.again': 'Propune din nou (înlocuiește rândurile)',
  'food.describe.required': 'Scrie ce ai mâncat.',
  'food.describe.tooLong': 'Folosește cel mult 500 de caractere.',
  'food.describe.manyWords': 'Folosește cel mult 20 de cuvinte.',
  'food.describe.lines': 'Rânduri propuse',
  'food.describe.none': 'Niciun rând de salvat.',
  'food.describe.unmatched': 'Cuvinte fără potrivire',
  'food.describe.addManual': 'Adaugă manual: {word}',
  'food.describe.line': 'Rândul „{word}”',
  'food.describe.product': 'Produsul',
  'food.describe.chooseProduct': 'Alege un produs sau șterge rândul.',
  'food.describe.remove': 'Șterge rândul „{word}”',
  'food.describe.energy100': 'Energie la 100 g (kcal)',
  'food.describe.energyUnknown': 'Energie necunoscută. Scrie valoarea de pe etichetă sau șterge rândul.',
  'food.describe.grams': 'Cantitatea mâncată (g)',
  'food.describe.macros': 'La 100 g: proteine {protein}, grăsimi {fat}, carbohidrați {carbs}.',
  'food.describe.gramsValue': '{amount} g',
  'food.describe.fix': 'Completează sau șterge rândurile marcate.',
  'food.describe.review': 'Verifică înainte de salvare',
  'food.describe.confirmTitle': 'Se salvează aceste intrări',
  'food.describe.confirm': 'Confirmă și salvează',
  'food.describe.edit': 'Înapoi la rânduri',
  'food.describe.partial': 'Intrări salvate: {saved}. Cele rămase sunt încă aici.',
} as const satisfies Record<string, string>;

export type DescribeKey = keyof typeof roDescribe;

/** The text of a key of this table; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tDescribe<K extends DescribeKey>(key: K, ...args: Params<typeof roDescribe, K>): string {
  return fill(roDescribe[key], args[0]);
}
