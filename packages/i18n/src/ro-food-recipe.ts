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
  // The recipe tab of SCR-072 and the builder (audit S31, F-099; drawings UI-192..UI-195, owner approved).
  'food.recipe.tab.foods': 'Alimente',
  'food.recipe.tab.recipes': 'Rețete',
  'food.recipe.list.label': 'Rețetele tale',
  'food.recipe.list.empty': 'Nu ai nicio rețetă încă.',
  'food.recipe.list.perPortion': '{energy} pe porție',
  'food.recipe.list.per100g': '{energy} la 100 g',
  'food.recipe.new': 'Rețetă nouă',
  'food.recipe.edit': 'Editează rețeta',
  'food.recipe.builder.name': 'Numele rețetei',
  'food.recipe.builder.addIngredient': 'Adaugă un ingredient',
  'food.recipe.builder.food': 'Aliment',
  'food.recipe.builder.chooseFood': 'Alege alimentul.',
  'food.recipe.builder.grams': 'Cantitate',
  'food.recipe.builder.add': 'Adaugă',
  'food.recipe.builder.cancel': 'Anulează',
  'food.recipe.builder.hint': 'Poți alege doar alimente proprii cu valori la 100 g.',
  'food.recipe.builder.weight': 'Greutatea preparatului gătit',
  'food.recipe.builder.portions': 'Număr de porții (opțional)',
  'food.recipe.builder.cookMinutes': 'Timp de gătit, în minute (opțional)',
  'food.recipe.builder.cookMinutesWhole': 'Introdu un număr întreg de minute, de la 0.',
  'food.recipe.builder.cost': 'Cost pe porție (opțional)',
  'food.recipe.builder.noCost': 'Nespecificat',
  'food.recipe.builder.save': 'Salvează rețeta',
  'food.recipe.builder.saved': 'Rețeta a fost salvată.',
  'food.recipe.builder.nameRequired': 'Scrie numele rețetei.',
  'food.recipe.builder.ingredientsRequired': 'Adaugă cel puțin un ingredient.',
  'food.recipe.builder.weightPositive': 'Introdu o greutate mai mare decât 0.',
  'food.recipe.builder.portionsWhole': 'Introdu un număr întreg de porții, de la 1.',
  'food.recipe.builder.oneUnit': 'Toate ingredientele trebuie să aibă aceeași unitate de energie (kcal sau kJ).',
  'food.recipe.builder.linesPending': 'Propune, apoi confirmă sau elimină fiecare rând scris.',
} as const satisfies Record<string, string>;

export type FoodRecipeKey = keyof typeof roFoodRecipe;

/** The text of a recipe key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tRecipe<K extends FoodRecipeKey>(key: K, ...args: Params<typeof roFoodRecipe, K>): string {
  return fill(roFoodRecipe[key], args[0]);
}
