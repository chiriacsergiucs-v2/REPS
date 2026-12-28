// Day vitamin and mineral totals and the EFSA reference values beside the day's totals (Task 933; F-094 Nutrient details).
// Pure. Only what the data states is used: a value the source lacks is unknown, never 0 (BR-008); no unit is converted and
// no reference value is derived. The loaded EFSA rows (table food_reference_values) hold no vitamin or mineral, and of the
// label nutrients only fibre (AI) and sodium (SSI) are absolute daily amounts: energy depends on an activity level, protein
// is per kg of body weight and fats and carbohydrates are shares of energy, so none of those is compared.
import { addDecimals, canonicalDecimal, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import { MICRONUTRIENT_KEYS, type CatalogExtras, type MicronutrientKey } from './catalog.ts';
import type { FoodEntry } from './types.ts';

export type ReferenceSex = 'male' | 'female';
/** What the person chose; both are optional and never preset. */
export type ReferenceProfile = { age: number | null; sex: ReferenceSex | null };

/** One row of `food_reference_values`: `cells` holds EFSA's values as published. */
export type ReferenceRow = {
  nutrient: string;
  population: string;
  ageFrom: number;
  ageTo: number;
  ageUnit: 'mo' | 'y';
  sex: string;
  cells: Record<string, unknown>;
};

export const REFERENCE_NUTRIENTS = ['fibre', 'sodium'] as const;
export type ReferenceNutrient = (typeof REFERENCE_NUTRIENTS)[number];
/** The EFSA name of each compared nutrient, the column it is read from and the kind of value that column is. */
export const REFERENCE_SOURCE = {
  fibre: { name: 'Dietary Fibre', column: 'AIs', kind: 'adequate_intake' },
  sodium: { name: 'Sodium', column: 'SSI', kind: 'safe_intake' },
} as const;

/** `value` is in grams per day, the unit the row states. */
export type ReferenceValue = { value: number; kind: (typeof REFERENCE_SOURCE)[ReferenceNutrient]['kind'] };

/** An age in completed years as typed; null when it is not a whole number from 1 to 999 (nothing is clamped). */
export function parseAge(raw: string): number | null {
  const text = raw.trim();
  return /^[1-9]\d{0,2}$/.test(text) ? Number(text) : null;
}

/**
 * The EFSA value for the chosen age and sex, from the rows for children and adults (not pregnancy or lactation). Null when
 * the age is not chosen, no row applies (a row for one sex needs the sex), the row's unit is not g/day, or more than one
 * row applies.
 */
export function referenceValue(
  rows: readonly ReferenceRow[],
  nutrient: ReferenceNutrient,
  { age, sex }: ReferenceProfile,
): ReferenceValue | null {
  if (age === null) return null;
  const { name, column, kind } = REFERENCE_SOURCE[nutrient];
  const sexName = sex === null ? null : sex === 'male' ? 'Male' : 'Female';
  const found = rows.filter(
    (row) =>
      row.nutrient === name &&
      (row.population === 'Children' || row.population === 'Adults') &&
      row.ageUnit === 'y' &&
      age >= row.ageFrom &&
      age <= row.ageTo &&
      (row.sex === 'Male/Female' || row.sex === sexName),
  );
  const [row] = found;
  if (!row || found.length > 1 || row.cells[`${column} Unit`] !== 'g/day') return null;
  const value = row.cells[column];
  return typeof value === 'number' ? { value, kind } : null;
}

export type MicronutrientTotal = {
  key: MicronutrientKey;
  total: Decimal;
  entriesWithValue: number;
  entriesWithout: number;
};

export type ProductMicronutrients = ReadonlyMap<string, CatalogExtras['micronutrients']>;

/**
 * The day's totals from the catalog's values per 100 g. Only an entry of a catalog product entered per 100 g counts: a
 * serving, millilitres, a whole portion or a food of another route has no known amount. A nutrient no entry has is left out.
 */
export function micronutrientTotals(
  entries: readonly FoodEntry[],
  products: ProductMicronutrients,
): MicronutrientTotal[] {
  return MICRONUTRIENT_KEYS.flatMap((key) => {
    let total = '0' as Decimal;
    let entriesWithValue = 0;
    for (const entry of entries) {
      if (!entry.catalogProductId || entry.basis !== 'per_100_g' || entry.portionQuantity === null) continue;
      const per100 = products.get(entry.catalogProductId)?.[key];
      if (per100 === undefined) continue;
      const amount = multiplyDecimals(canonicalDecimal(per100.toFixed(12)), entry.portionQuantity);
      total = addDecimals(total, multiplyDecimals(amount, '0.01' as Decimal));
      entriesWithValue += 1;
    }
    return entriesWithValue === 0
      ? []
      : [{ key, total, entriesWithValue, entriesWithout: entries.length - entriesWithValue }];
  });
}
