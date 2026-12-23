// Nutrient values (F-094; contracts.md §2.4 C-FO-28; ADR-026, D-483). Six optional per-basis values on a label entry:
// fibre, sugars, salt and saturated fat in grams, cholesterol and sodium in milligrams. A value that was not entered is
// null, never 0 (AC-F094-02); nothing is converted or clamped (QG-15). No reference intake value is coded.
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';

export const NUTRIENT_KEYS = ['fibre', 'sugars', 'salt', 'saturatedFat', 'cholesterol', 'sodium'] as const;
export type NutrientKey = (typeof NUTRIENT_KEYS)[number];
export type NutrientUnit = 'g' | 'mg';
export const NUTRIENT_UNIT: Record<NutrientKey, NutrientUnit> = {
  fibre: 'g',
  sugars: 'g',
  salt: 'g',
  saturatedFat: 'g',
  cholesterol: 'mg',
  sodium: 'mg',
};

/** The label form's nutrient fields as typed ("2,5"); an empty field is not entered. */
export type NutrientDraft = Partial<Record<NutrientKey, string>>;

/** The per-basis field name of a nutrient on `FoodEntry` and `LabelEntryInput`. */
export const perBasisField = <K extends string>(key: K) => `${key}PerBasis` as const;

/** Every per-basis field of a food entry or saved meal line: the three macros, then the nutrients (Task 883). */
export const PER_BASIS_FIELDS = (['protein', 'fat', 'carbohydrate', ...NUTRIENT_KEYS] as const).map(perBasisField);

/** The `field:column::text` select list of the per-basis fields ("saturatedFatPerBasis:saturated_fat_per_basis::text"). */
export const PER_BASIS_COLUMNS = PER_BASIS_FIELDS.map(
  (field) => `${field}:${field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)}::text`,
);

export type DayNutrientLine = {
  nutrient: NutrientKey;
  total: Decimal;
  entriesWithValue: number;
  entriesWithout: number;
};
export type DayNutrients = { journalDate: CivilDate; lines: DayNutrientLine[] };
