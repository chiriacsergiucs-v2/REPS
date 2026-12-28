// Catalog product (Task 250, PT-502; F-005, contracts.md §2.4): a public reference row of the local catalog copy. Values
// are per 100 g as the source gives them; a value the source lacks is null, never zero (BR-008).
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import type { NutrientDraft } from './nutrients.ts';
import type { NutriScoreGrade } from './nutriscore.ts';
import type { LabelEntryDraft, MacroValues } from './validate.ts';

export type CatalogSource = 'open_food_facts' | 'usda_fdc' | 'curated';

/** What a source states beyond energy and macros; a key it lacks is absent. */
export type CatalogFacts = {
  /** Grams per 100 g. */
  fiber?: number;
  sugar?: number;
  saturatedFat?: number;
  salt?: number;
  /** Declared allergens; an empty or absent list does not mean the product has none. */
  allergens?: CatalogAllergen[];
  ingredients?: string;
  portions?: { label: string; grams: number }[];
};
export type CatalogAllergen =
  | 'gluten'
  | 'milk'
  | 'eggs'
  | 'nuts'
  | 'peanuts'
  | 'soy'
  | 'fish'
  | 'crustaceans'
  | 'molluscs'
  | 'celery'
  | 'mustard'
  | 'sesame'
  | 'sulphites'
  | 'lupin';

/** The source's food category, as the database allows it. */
export type FoodCategory =
  | 'dairy_eggs'
  | 'meat'
  | 'fish'
  | 'vegetables'
  | 'fruit'
  | 'nuts_seeds'
  | 'cereals'
  | 'sweets'
  | 'salty_snacks'
  | 'fats'
  | 'sauces_soups_spices'
  | 'drinks'
  | 'alcohol'
  | 'ready_meals'
  | 'other';

/** Vitamins and minerals per 100 g, in display order; the unit is the key's suffix. */
export const MICRONUTRIENT_KEYS = [
  'vitamin_a_ug',
  'vitamin_d_ug',
  'vitamin_e_mg',
  'vitamin_k_ug',
  'vitamin_c_mg',
  'vitamin_b1_mg',
  'vitamin_b2_mg',
  'niacin_mg',
  'pantothenic_acid_mg',
  'vitamin_b6_mg',
  'biotin_ug',
  'folate_ug',
  'vitamin_b12_ug',
  'choline_mg',
  'calcium_mg',
  'phosphorus_mg',
  'magnesium_mg',
  'potassium_mg',
  'chloride_mg',
  'iron_mg',
  'zinc_mg',
  'copper_mg',
  'manganese_mg',
  'selenium_ug',
  'iodine_ug',
  'molybdenum_ug',
  'fluoride_ug',
] as const;
export type MicronutrientKey = (typeof MICRONUTRIENT_KEYS)[number];

/** A representative photo of a food, with the credit its licence asks for. */
export type CatalogImage = {
  licence: string;
  attribution: string;
  sourceUrl: string;
  /** Base64 of a WebP file. */
  data: string;
};

/** What one product has beyond the search answer; a key the source lacks is absent, never zero (BR-008). */
export type CatalogExtras = {
  micronutrients: Partial<Record<MicronutrientKey, number>> | null;
  images: CatalogImage[];
};

/** The deed of a stored licence name ("CC BY 4.0", "CC0"); null for a name this does not know. */
export function licenceUrl(licence: string): string | null {
  if (licence === 'CC0') return 'https://creativecommons.org/publicdomain/zero/1.0/';
  const version = /^CC BY (\d\.\d)$/.exec(licence)?.[1];
  return version ? `https://creativecommons.org/licenses/by/${version}/` : null;
}

export type CatalogProduct = {
  id: Uuid;
  source: CatalogSource;
  sourceCode: string;
  name: string;
  gtin: string | null;
  energyKcalPer100g: Decimal | null;
  proteinPer100g: Decimal | null;
  fatPer100g: Decimal | null;
  carbohydratePer100g: Decimal | null;
  fetchedAt: Instant;
  /** The source's grade (Task 257); null when it has none, absent on a read that does not carry it. */
  nutriscoreGrade?: NutriScoreGrade | null;
  /** Set by the import (Task 269); null when not verified, absent on a read that does not carry it. */
  verification?: 'verified' | null;
  /** The product's brand; null when the source has none, absent on a read that does not carry it. */
  brand?: string | null;
  /** Null when the source states nothing more, absent on a read that does not carry it. */
  facts?: CatalogFacts | null;
  /** Null when the source states no category, absent on a read that does not carry it. */
  category?: FoodCategory | null;
};

/** The source facts that are also entry nutrient fields (F-094). */
const FACT_NUTRIENTS = [
  ['fiber', 'fibre'],
  ['sugar', 'sugars'],
  ['salt', 'salt'],
  ['saturatedFat', 'saturatedFat'],
] as const;

/**
 * The nutrient fields after the basis changes: the values filled from a product are per 100 g, so on another basis an
 * unchanged one is emptied; on the product's basis the empty ones are filled again. Typed values stay.
 */
export function nutrientsOnBasis(
  origin: Pick<LabelEntryDraft, 'basis' | 'nutrients'>,
  basis: LabelEntryDraft['basis'],
  current: NutrientDraft = {},
): NutrientDraft {
  if (basis === origin.basis) return { ...origin.nutrients, ...current };
  const filled = new Set<string>(
    FACT_NUTRIENTS.map(([, key]) => key).filter((key) => current[key] === origin.nutrients?.[key]),
  );
  return Object.fromEntries(Object.entries(current).filter(([key]) => !filled.has(key)));
}

/** A source's portion text for a button that also shows the grams: the repeated weight goes, "portion" is Romanian. */
export function portionText(label: string): string {
  const text = label
    .replace(/\(\s*[\d.,]+\s*(g|gr|grams?|grame)\s*\)/gi, '')
    .replace(/\/\s*[\d.,]+\s*(g|gr|grams?|grame)\b/gi, '')
    .trim();
  if (/^[\d.,]*\s*(g|gr|grams?|grame)?\.?$/i.test(text)) return '';
  return text
    .replace(/^(1\s+)?(portions?|servings?)\b/i, '1 porție')
    .replace(/\b(portions|servings)\b/gi, 'porții')
    .replace(/\b(portion|serving)\b/gi, 'porție');
}

/** The most products one search asks for; the database refuses more. */
export const CATALOG_PAGE = 50;

/** The search bounds of `food_search_catalog` (C-FO-72); the database refuses anything outside them. */
export const CATALOG_QUERY_MAX_LENGTH = 200;
export const CATALOG_QUERY_MAX_WORDS = 10;

/** Why a query is not sent: under 2 letters or digits, or over the word cap. */
export function catalogQueryProblem(query: string): 'too_short' | 'too_many_words' | null {
  const words = query.normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? [];
  if ([...words.join('')].length < 2) return 'too_short';
  return words.length > CATALOG_QUERY_MAX_WORDS ? 'too_many_words' : null;
}

/**
 * The label form filled from a product, for the person to check and save (Task 251): per 100 g and kcal, the portion
 * empty. An unknown energy leaves the field empty. The values are copied, so a later catalog change never touches a
 * saved entry (F-005).
 */
export function catalogDraft(product: CatalogProduct, journalDate: CivilDate, entryZone: IanaZone): LabelEntryDraft {
  const macros: MacroValues = {};
  if (product.proteinPer100g !== null) macros.proteinPerBasis = product.proteinPer100g;
  if (product.fatPer100g !== null) macros.fatPerBasis = product.fatPer100g;
  if (product.carbohydratePer100g !== null) macros.carbohydratePerBasis = product.carbohydratePer100g;
  const nutrients: NutrientDraft = {};
  for (const [fact, key] of FACT_NUTRIENTS) {
    const value = product.facts?.[fact];
    if (value !== undefined) nutrients[key] = String(value).replace('.', ',');
  }
  return {
    route: 'catalog',
    catalogProductId: product.id,
    foodName: product.name,
    labelEnergyValue: product.energyKcalPer100g?.replace('.', ',') ?? '',
    energyUnit: 'kcal',
    basis: 'per_100_g',
    preparationState: 'not_stated',
    weighedPrepared: false,
    portionQuantity: '',
    portionMeasure: null,
    journalDate,
    entryZone,
    copiedFrom: null,
    macros,
    ...(Object.keys(nutrients).length ? { nutrients } : {}),
  };
}
