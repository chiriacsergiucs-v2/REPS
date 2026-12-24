// Romanian text of the recipe screen (Task 181, F-115; SCR-088, drawing UI-164): every text is the drawing's, except
// `perPortion.none` (owner text, audit N55). Kept out
// of the merged `ro` table and loaded with the food chunk (QG-18, D-481), so it leaves a build without F-115 (T-201).
import { fill, type Params } from './index.ts';

export const roFoodRecipe = {
  'food.recipe.perPortion.intro':
    'Valori pentru o porție. Rețeta are {n} porție. | Valori pentru o porție. Rețeta are {n} porții. | Valori pentru o porție. Rețeta are {n} de porții.',
  'food.recipe.perPortion.title': 'Pe porție',
  'food.recipe.perPortion.protein': 'proteine, g',
  'food.recipe.perPortion.carbohydrate': 'carbohidrați, g',
  'food.recipe.perPortion.fat': 'grăsimi, g',
  'food.recipe.perPortion.log': 'Adaugă o porție în jurnal',
  'food.recipe.perPortion.none': 'Valorile nutriționale nu pot fi calculate pentru această rețetă.',
  'food.recipe.ingredients': 'Ingrediente',
} as const satisfies Record<string, string>;

export type FoodRecipeKey = keyof typeof roFoodRecipe;

/** The text of a recipe key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRecipe<K extends FoodRecipeKey>(key: K, ...args: Params<typeof roFoodRecipe, K>): string {
  return fill(roFoodRecipe[key], args[0]);
}
