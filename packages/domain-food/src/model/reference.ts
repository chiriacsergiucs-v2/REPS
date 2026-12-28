// Day vitamin and mineral totals and the EFSA reference values beside the day's totals (Task 933; F-094 Nutrient details).
// Pure. Only what the data states is used: a value the source lacks is unknown, never 0 (BR-008); no dietary equivalent is
// converted and no reference value is derived; a metric step (g to mg) is exact. Of the label nutrients only fibre and sodium are compared:
// energy depends on an activity level, protein is per kg of body weight and fats and carbohydrates are shares of energy.
import { addDecimals, canonicalDecimal, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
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

/** The label nutrients compared; the vitamins and minerals are compared where some entry states them. */
export const REFERENCE_NUTRIENTS = ['fibre', 'sodium'] as const;
export type ReferenceNutrient = (typeof REFERENCE_NUTRIENTS)[number] | MicronutrientKey;

/** What the person should know when EFSA's value is not defined the way the food sources define theirs. */
export type ReferenceCaveat = 'retinol_equivalent' | 'folate_equivalent' | 'phylloquinone';

/** Per nutrient its EFSA name, the absolute daily unit EFSA states it in, and the caveat to say with it. */
export const REFERENCE_SOURCE: Record<
  ReferenceNutrient,
  { name: string; unit: string; caveat?: ReferenceCaveat | undefined }
> = {
  fibre: { name: 'Dietary Fibre', unit: 'g/day' },
  sodium: { name: 'Sodium', unit: 'g/day' },
  vitamin_a_ug: { name: 'Vitamin A', unit: 'μg RE/day', caveat: 'retinol_equivalent' },
  vitamin_d_ug: { name: 'Vitamin D', unit: 'μg/day' },
  vitamin_e_mg: { name: 'Vitamin E', unit: 'mg/day' },
  vitamin_k_ug: { name: 'Vitamin K as phylloquinone', unit: 'μg/day', caveat: 'phylloquinone' },
  vitamin_c_mg: { name: 'Vitamin C', unit: 'mg/day' },
  // Thiamin and niacin are stated per MJ of energy, so they have no daily amount.
  vitamin_b1_mg: { name: 'Thiamin', unit: 'mg/day' },
  vitamin_b2_mg: { name: 'Riboflavin', unit: 'mg/day' },
  niacin_mg: { name: 'Niacin', unit: 'mg/day' },
  pantothenic_acid_mg: { name: 'Pantothenic acid', unit: 'mg/day' },
  vitamin_b6_mg: { name: 'Vitamin B6', unit: 'mg/day' },
  biotin_ug: { name: 'Biotin', unit: 'μg/day' },
  folate_ug: { name: 'Folate', unit: 'μg DFE/day', caveat: 'folate_equivalent' },
  vitamin_b12_ug: { name: 'Cobalamin (vitamin B12)', unit: 'μg/day' },
  choline_mg: { name: 'Choline', unit: 'mg/day' },
  calcium_mg: { name: 'Calcium', unit: 'mg/day' },
  phosphorus_mg: { name: 'Phosphorus', unit: 'mg/day' },
  magnesium_mg: { name: 'Magnesium', unit: 'mg/day' },
  potassium_mg: { name: 'Potassium', unit: 'mg/day' },
  chloride_mg: { name: 'Chloride', unit: 'g/day' },
  iron_mg: { name: 'Iron', unit: 'mg/day' },
  zinc_mg: { name: 'Zinc', unit: 'mg/day' },
  copper_mg: { name: 'Copper', unit: 'mg/day' },
  manganese_mg: { name: 'Manganese', unit: 'mg/day' },
  selenium_ug: { name: 'Selenium', unit: 'μg/day' },
  iodine_ug: { name: 'Iodine', unit: 'μg/day' },
  molybdenum_ug: { name: 'Molybdenum', unit: 'μg/day' },
  fluoride_ug: { name: 'Fluoride', unit: 'mg/day' },
};

/** The columns that are a daily intake to aim for, in EFSA's order of preference. Averages and upper levels are not. */
const INTAKE_COLUMNS = [
  ['PRIs', 'population_intake'],
  ['AIs', 'adequate_intake'],
  ['SSI', 'safe_intake'],
] as const;

/** Stated by EFSA in one metric unit and totalled here in the next smaller one: shown in the total's, exactly. */
const TOTAL_UNIT: Partial<Record<ReferenceNutrient, 'mg' | 'ug'>> = {
  sodium: 'mg',
  chloride_mg: 'mg',
  fluoride_ug: 'ug',
};

export type ReferenceAnswer =
  /** `value` is per day in `unit`, the unit of the day's total. */
  | { kind: 'value'; value: number; unit: 'g' | 'mg' | 'ug'; intake: (typeof INTAKE_COLUMNS)[number][1] }
  /** `several`: rows with different values apply and nothing the person chose tells them apart. */
  | { kind: 'need_age' | 'need_sex' | 'several' | 'per_energy' | 'none' };

/** An age in completed years as typed; null when it is not a whole number from 1 to 999 (nothing is clamped). */
export function parseAge(raw: string): number | null {
  const text = raw.trim();
  return /^[1-9]\d{0,2}$/.test(text) ? Number(text) : null;
}

const micro = (unit: unknown): string => String(unit).replace('µ', 'μ');

/** The rows for children and adults (not pregnancy or lactation) that hold this age; a row for one sex needs it. */
function applicable(rows: readonly ReferenceRow[], name: string, age: number, sex: ReferenceSex | null) {
  const sexName = sex === null ? null : sex === 'male' ? 'Male' : 'Female';
  return rows.filter(
    (row) =>
      row.nutrient === name &&
      (row.population === 'Children' || row.population === 'Adults') &&
      row.ageUnit === 'y' &&
      age >= row.ageFrom &&
      age <= row.ageTo &&
      // "Male (LPI 300 mg/day)" is a row for one sex that also depends on something not asked.
      (row.sex === 'Male/Female' || row.sex.split(' (')[0] === sexName),
  );
}

/** The EFSA value for the chosen age and sex, or why there is none. */
export function referenceAnswer(
  rows: readonly ReferenceRow[],
  nutrient: ReferenceNutrient,
  { age, sex }: ReferenceProfile,
): ReferenceAnswer {
  if (age === null) return { kind: 'need_age' };
  const { name, unit } = REFERENCE_SOURCE[nutrient];
  const found = applicable(rows, name, age, sex);
  const [row] = found;
  if (!row) {
    if (sex !== null) return { kind: 'none' };
    // Rows for one sex each: ask only when the choice changes what can be shown.
    const female = referenceAnswer(rows, nutrient, { age, sex: 'female' });
    const male = referenceAnswer(rows, nutrient, { age, sex: 'male' });
    if (JSON.stringify(female) === JSON.stringify(male)) return female;
    return female.kind === 'value' || male.kind === 'value' ? { kind: 'need_sex' } : { kind: 'several' };
  }
  const column = INTAKE_COLUMNS.find(([key]) => typeof row.cells[key] === 'number');
  const stated = micro(row.cells[`${column?.[0] ?? 'PRIs'} Unit`]);
  if (stated.endsWith('/MJ')) return { kind: 'per_energy' };
  if (found.length > 1) return { kind: 'several' };
  if (!column || stated !== unit) return { kind: 'none' };
  const symbol = unit.startsWith('μg') ? 'ug' : unit.startsWith('mg') ? 'mg' : 'g';
  const value = row.cells[column[0]] as number;
  const total = TOTAL_UNIT[nutrient];
  if (!total) return { kind: 'value', value, unit: symbol, intake: column[1] };
  const exact = multiplyDecimals(canonicalDecimal(value.toFixed(12)), '1000' as Decimal);
  return { kind: 'value', value: Number(exact), unit: total, intake: column[1] };
}

export type MicronutrientTotal = {
  key: MicronutrientKey;
  total: Decimal;
  entriesWithValue: number;
  entriesWithout: number;
};

export type ProductMicronutrients = ReadonlyMap<string, CatalogExtras['micronutrients']>;

/** Whether the entry's amount of a catalog value per 100 g is known. */
export const hasCatalogAmount = (
  entry: FoodEntry,
): entry is FoodEntry & { catalogProductId: Uuid; portionQuantity: Decimal } =>
  Boolean(entry.catalogProductId) && entry.basis === 'per_100_g' && entry.portionQuantity !== null;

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
      if (!hasCatalogAmount(entry)) continue;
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
