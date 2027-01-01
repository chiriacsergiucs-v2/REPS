// Romanian text of the per-meal targets (Task 210, F-106; proposed here, for the copy review). Kept out of the merged `ro`
// table and loaded with the food chunk (QG-18, D-481). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roW6Food = {
  'food.mealTargets.title': 'Ținte pe mese',
  'food.mealTargets.progress': '{meal}: {logged} din {target} kcal',
  'food.mealTargets.target': '{meal}: țintă {target} kcal',
  'food.mealTargets.none': '{meal}: fără țintă',
  'food.mealTargets.kj': 'intrările în kJ nu sunt incluse',
  'food.mealTargets.macros': 'țintă: {macros}',
  'food.mealTargets.protein': 'proteine {amount} g',
  'food.mealTargets.carbs': 'carbohidrați {amount} g',
  'food.mealTargets.fat': 'grăsimi {amount} g',
  'food.mealTargets.energy': 'Energie (kcal)',
  'food.mealTargets.open': 'Schimbă ținta unei mese',
  'food.mealTargets.save': 'Salvează ținta mesei',
  'food.mealTargets.saved': 'Ținta mesei a fost salvată.',
  'food.mealTargets.invalid':
    'Alege masa și introdu o energie mai mare decât 0. Proteinele, carbohidrații și grăsimile pot rămâne goale.',
} as const satisfies Record<string, string>;

export type W6FoodKey = keyof typeof roW6Food;

/** The text of a meal target key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tMealTargets<K extends W6FoodKey>(key: K, ...args: Params<typeof roW6Food, K>): string {
  return fill(roW6Food[key], args[0]);
}
