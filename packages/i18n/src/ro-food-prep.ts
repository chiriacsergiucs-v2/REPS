// Romanian text of the prep session, the step editor and kitchen mode (Tasks 179, 183; F-114, F-127; drawings UI-163,
// UI-176). Texts not in the drawings are proposed. Kept out of the merged `ro` table and loaded with the food chunk
// (QG-18, D-481), so it leaves a build without the features (T-201).
import { fill, type Params } from './index.ts';

export const roFoodPrep = {
  'food.prep.title': 'Sesiune de pregătire',
  'food.prep.intro': 'Pașii pentru gătitul în avans. Poți schimba ordinea din pagina fiecărei rețete.',
  'food.prep.noPlan': 'Nu ai un plan pentru săptămâna aceasta.',
  'food.prep.toPlan': 'Mergi la planul săptămânii',
  'food.prep.noRecipes': 'Planul săptămânii nu are rețete.',
  'food.prep.noSteps': 'Rețetele din plan nu au pași încă.',
  'food.prep.steps': 'Pași',
  'food.prep.batches': 'Rezultat',
  'food.prep.batch': '{grams} g de „{name}”',
  'food.prep.ingredients': 'Ingrediente',
  'food.prep.notIncluded': 'Neincluse, fiindcă rețeta nu are greutatea gătită: {names}.',
  'food.prep.minutes': '{n} min',
  'food.prep.notIncluded': 'Neincluse, fiindcă sunt rețete copiate fără ingrediente: {names}.',

  'food.steps.title': 'Pași de preparare',
  'food.steps.empty': 'Rețeta nu are pași încă.',
  'food.steps.text': 'Pasul {n}',
  'food.steps.minutes': 'Minute (opțional)',
  'food.steps.minutesName': 'Minute (opțional) pentru pasul {n}',
  'food.steps.add': 'Adaugă un pas',
  'food.steps.up': 'Mută mai sus',
  'food.steps.upName': 'Mută mai sus pasul {n}',
  'food.steps.down': 'Mută mai jos',
  'food.steps.downName': 'Mută mai jos pasul {n}',
  'food.steps.remove': 'Șterge pasul',
  'food.steps.removeName': 'Șterge pasul {n}',
  'food.steps.save': 'Salvează pașii',
  'food.steps.saved': 'Pașii au fost salvați.',
  'food.steps.textRequired': 'Scrie ce faci la acest pas.',
  'food.steps.textTooLong': 'Pasul are cel mult 2000 de caractere.',
  'food.steps.minutesWhole': 'Introdu un număr întreg de minute, cel mult 99999.',
  'food.steps.tooMany': 'O rețetă are cel mult 100 de pași.',
  'food.steps.rereadFailed':
    'Rețeta a fost modificată între timp și nu a putut fi citită din nou. Pașii scriși aici rămân. Salvează din nou.',
  'food.steps.stale': 'Rețeta a fost modificată între timp. Salvează din nou ca să păstrezi pașii scriși aici.',

  'food.kitchen.title': 'Mod bucătărie',
  'food.kitchen.open': 'Gătește pas cu pas',
  'food.kitchen.exit': 'Ieși din modul bucătărie',
  'food.kitchen.position': 'Pasul {n} din {total}',
  'food.kitchen.empty': 'Rețeta nu are pași încă.',
  'food.kitchen.back': 'Înapoi',
  'food.kitchen.next': 'Pasul următor',
  'food.kitchen.timer.start': 'Pornește cronometrul ({n} min)',
  'food.kitchen.timer.stop': 'Oprește cronometrul',
  'food.kitchen.timer.left': 'Timp rămas: {time}',
  'food.kitchen.timer.done': 'Timpul a expirat.',
  'food.kitchen.timer.stepLeft': 'Pasul {n}: timp rămas {time}',
  'food.kitchen.timer.stepDone': 'Pasul {n}: timpul a expirat.',
} as const satisfies Record<string, string>;

export type FoodPrepKey = keyof typeof roFoodPrep;

/** The text of a prep key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tPrep<K extends FoodPrepKey>(key: K, ...args: Params<typeof roFoodPrep, K>): string {
  return fill(roFoodPrep[key], args[0]);
}
