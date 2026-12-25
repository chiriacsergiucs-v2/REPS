// The key tables the food screens of the web and the phone share (ADR-014): which key names a unit, a basis, a
// preparation state, a measure, a nutrient, a target unit and a weekday, and the message of the command errors every
// write shares. The keys are the model's values; each screen types a table with its model type, so a missing value fails
// the typecheck there.
import { plural, pluralText, t, type Key } from './index.ts';

export const UNIT_KEY = { kcal: 'food.unit.kcal', kJ: 'food.unit.kJ' } as const satisfies Record<string, Key>;
export const BASIS_KEY = {
  per_100_g: 'food.basis.per100g',
  per_100_ml: 'food.basis.per100ml',
  per_serving: 'food.basis.perServing',
} as const satisfies Record<string, Key>;
export const PREP_KEY = {
  not_stated: 'food.prep.notStated',
  as_sold: 'food.prep.asSold',
  prepared: 'food.prep.prepared',
} as const satisfies Record<string, Key>;
export const MEASURE_KEY = {
  g: 'food.measure.g',
  mL: 'food.measure.ml',
  serving: 'food.measure.servings',
} as const satisfies Record<string, Key>;
/** "150 g", "1 porție", "20 de porții": an amount as formatted by the caller, with its measure in the matching form. */
export function measuredAmount(amount: string, count: number, measure: keyof typeof MEASURE_KEY): string {
  if (measure === 'serving') return pluralText(t('food.measure.servingsCount', { n: amount }), count);
  return `${amount} ${t(MEASURE_KEY[measure])}`;
}
export const NUTRIENT_LABEL = {
  fibre: 'food.nutrient.fibre',
  sugars: 'food.nutrient.sugars',
  salt: 'food.nutrient.salt',
  saturatedFat: 'food.nutrient.saturatedFat',
  cholesterol: 'food.nutrient.cholesterol',
  sodium: 'food.nutrient.sodium',
  water: 'food.nutrient.water',
} as const satisfies Record<string, Key>;
export const MACRO_LINE_KEY = {
  carbohydrate: 'food.day.macros.carbohydrate',
  protein: 'food.day.macros.protein',
  fat: 'food.day.macros.fat',
} as const satisfies Record<string, Key>;
export const MACRO_NAME_KEY = {
  carbohydrate: 'nutrient.carbs',
  protein: 'nutrient.protein',
  fat: 'nutrient.fat',
} as const satisfies Record<string, Key>;
/** How many entries of a day carry no value for a nutrient (BR-008), in the matching plural form. */
export function withoutText(count: number): string {
  const n = String(count);
  return plural(count, {
    one: t('food.nutrient.withoutOne'),
    few: t('food.nutrient.withoutMany', { n }),
    other: t('food.nutrient.withoutLarge', { n }),
  });
}
export const AMOUNT_UNIT_KEY = {
  g: 'food.measure.g',
  mg: 'food.unit.mg',
  ml: 'food.measure.ml',
} as const satisfies Record<string, Key>;
export const WEEKDAY_KEY = {
  1: 'food.weekday.1',
  2: 'food.weekday.2',
  3: 'food.weekday.3',
  4: 'food.weekday.4',
  5: 'food.weekday.5',
  6: 'food.weekday.6',
  7: 'food.weekday.7',
} as const satisfies Record<number, Key>;

/**
 * The food message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent required),
 * or null for a kind the screen maps itself. Each screen's mapper asks this first, so the copies cannot disagree.
 */
export function baseCommandMessage(error: { kind: string }): Key | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'food.form.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}
