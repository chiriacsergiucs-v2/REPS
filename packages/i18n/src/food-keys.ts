// The key tables the food screens of the web and the phone share (ADR-014): which key names a unit, a basis, a
// preparation state, a measure, a nutrient, a target unit and a weekday, and the message of the command errors every
// write shares. The keys are the model's values; each screen types a table with its model type, so a missing value fails
// the typecheck there.
import type { Key } from './index.ts';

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
export const NUTRIENT_LABEL = {
  fibre: 'food.nutrient.fibre',
  sugars: 'food.nutrient.sugars',
  salt: 'food.nutrient.salt',
  saturatedFat: 'food.nutrient.saturatedFat',
  cholesterol: 'food.nutrient.cholesterol',
  sodium: 'food.nutrient.sodium',
  water: 'food.nutrient.water',
} as const satisfies Record<string, Key>;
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
