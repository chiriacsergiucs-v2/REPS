// Romanian text of the recipe link (Task 280, F-119; SCR-092, drawing UI-168; the open action is drawn on UI-164).
// The keys marked "proposed" are new wording, not drawn and not yet approved by the owner. Kept out of the merged `ro`
// table and loaded with the food chunk (QG-18, D-481).
import { fill, type Params } from './index.ts';

export const roRunA = {
  'food.recipe.sourceUrl': 'Adresa paginii',
  'food.recipe.openSource': 'Deschide linkul rețetei',
  'food.recipe.link.title': 'Linkul rețetei',
  'food.recipe.link.intro': 'Păstrează adresa paginii de unde ai luat rețeta.',
  'food.recipe.link.warning': 'Linkul se deschide în browser, în afara aplicației. Verifică-l înainte să îl salvezi.',
  'food.recipe.link.savedTitle': 'Rețeta salvată',
  'food.recipe.link.savedState': 'Link salvat',
  'food.recipe.link.open': 'Deschide',
  'food.recipe.link.save': 'Salvează linkul',
  'food.recipe.link.delete': 'Șterge linkul',
  // proposed
  'food.recipe.link.invalid': 'Scrie o adresă completă, care începe cu https://.',
  // proposed
  'food.recipe.link.tooLong': 'Adresa este prea lungă: cel mult 2000 de caractere.',
  // proposed
  'food.recipe.link.saved': 'Linkul a fost salvat.',
  // proposed
  'food.recipe.link.deleted': 'Linkul a fost șters.',
  // proposed
  'food.recipe.link.ingredientGone':
    'Un ingredient al rețetei a fost șters. Editează rețeta înainte să salvezi linkul.',
} as const satisfies Record<string, string>;

export type RunAKey = keyof typeof roRunA;

export function tRunA<K extends RunAKey>(key: K, ...args: Params<typeof roRunA, K>): string {
  return fill(roRunA[key], args[0]);
}
