// Romanian text of a catalog product's category, vitamins, minerals and photo (F-005; proposed, for the copy review).
// Kept out of the merged `ro` table and loaded with the food screens that show it (QG-18). Typed keys as `t()` (QG-07).
import { fill, type Params } from './index.ts';

export const roFoodExtras = {
  'food.category.dairy_eggs': 'Lactate și ouă',
  'food.category.meat': 'Carne',
  'food.category.fish': 'Pește și fructe de mare',
  'food.category.vegetables': 'Legume',
  'food.category.fruit': 'Fructe',
  'food.category.nuts_seeds': 'Nuci și semințe',
  'food.category.cereals': 'Cereale',
  'food.category.sweets': 'Dulciuri',
  'food.category.salty_snacks': 'Gustări sărate',
  'food.category.fats': 'Grăsimi și uleiuri',
  'food.category.sauces_soups_spices': 'Sosuri, supe și condimente',
  'food.category.drinks': 'Băuturi',
  'food.category.alcohol': 'Băuturi alcoolice',
  'food.category.ready_meals': 'Mâncăruri gata preparate',
  'food.category.other': 'Alte alimente',
  'food.micro.vitamin_a_ug': 'Vitamina A {value} µg',
  'food.micro.vitamin_d_ug': 'Vitamina D {value} µg',
  'food.micro.vitamin_e_mg': 'Vitamina E {value} mg',
  'food.micro.vitamin_k_ug': 'Vitamina K {value} µg',
  'food.micro.vitamin_c_mg': 'Vitamina C {value} mg',
  'food.micro.vitamin_b1_mg': 'Vitamina B1 (tiamină) {value} mg',
  'food.micro.vitamin_b2_mg': 'Vitamina B2 (riboflavină) {value} mg',
  'food.micro.niacin_mg': 'Niacină (vitamina B3) {value} mg',
  'food.micro.pantothenic_acid_mg': 'Acid pantotenic (vitamina B5) {value} mg',
  'food.micro.vitamin_b6_mg': 'Vitamina B6 {value} mg',
  'food.micro.biotin_ug': 'Biotină {value} µg',
  'food.micro.folate_ug': 'Folat (vitamina B9) {value} µg',
  'food.micro.vitamin_b12_ug': 'Vitamina B12 {value} µg',
  'food.micro.choline_mg': 'Colină {value} mg',
  'food.micro.calcium_mg': 'Calciu {value} mg',
  'food.micro.phosphorus_mg': 'Fosfor {value} mg',
  'food.micro.magnesium_mg': 'Magneziu {value} mg',
  'food.micro.potassium_mg': 'Potasiu {value} mg',
  'food.micro.chloride_mg': 'Clorură {value} mg',
  'food.micro.iron_mg': 'Fier {value} mg',
  'food.micro.zinc_mg': 'Zinc {value} mg',
  'food.micro.copper_mg': 'Cupru {value} mg',
  'food.micro.manganese_mg': 'Mangan {value} mg',
  'food.micro.selenium_ug': 'Seleniu {value} µg',
  'food.micro.iodine_ug': 'Iod {value} µg',
  'food.micro.molybdenum_ug': 'Molibden {value} µg',
  'food.micro.fluoride_ug': 'Fluorură {value} µg',
  'food.extras.title': 'Vitamine, minerale și fotografie',
  'food.extras.hide': 'Ascunde vitaminele, mineralele și fotografia',
  'food.extras.micronutrients': 'Vitamine și minerale la 100 g',
  'food.extras.none': 'Sursa nu are date despre vitamine și minerale și nu avem o fotografie pentru acest produs.',
  'food.extras.photoAlt': 'Fotografie orientativă: {name}',
  'food.extras.credit': 'Fotografie orientativă. Autor: {author}',
  'food.extras.photoSource': 'Sursa fotografiei',
  'food.extras.licenceText': 'Textul licenței {licence}',
} as const satisfies Record<string, string>;

export type FoodExtrasKey = keyof typeof roFoodExtras;

/** The text of a key of this table; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tFoodExtras<K extends FoodExtrasKey>(key: K, ...args: Params<typeof roFoodExtras, K>): string {
  return fill(roFoodExtras[key], args[0]);
}
