// Personal food model (Task 140, PT-201; PF-004 custom foods, F-099; contract C-FO-60, ADR-035). A personal food is a
// client's own food with values per 100 g or per 100 mL. The basis is required and never preselected (D-301), mass and
// volume are never crossed (BR-004), kJ and kcal are never combined or converted (BR-003, D-302), nothing is clamped
// (QG-15, ADR-012). The per-portion result reuses `computePortionEnergy` (exact decimal arithmetic, RISK-019). The
// server runs the same vectors (`food_save_personal_food`, T-057); this check never replaces it. No screen, no data
// adapter, no recipes. Pure: imports only the kernel and the food model (EN-4).
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import { computePortionEnergy } from './energy.ts';
import { validateCode, type CodeError } from './gtin.ts';
import type { EnergyUnit } from './types.ts';
import { readDecimal } from './validate.ts';

/** The two bases a personal food is stored in (ADR-035; C-FO-60). A serving basis belongs to a label entry, not here. */
export type PersonalFoodBasis = 'per_100_g' | 'per_100_ml';

/** The fields a personal food check names. */
export type PersonalFoodField =
  | 'name'
  | 'basis'
  | 'energyUnit'
  | 'energyValue'
  | 'proteinPerBasis'
  | 'fatPerBasis'
  | 'carbohydratePerBasis'
  | 'portionQuantity'
  | 'code';

/** Why a field is refused. Every pair has a message key id (`messageKey` of the problem). */
export type PersonalFoodCode = 'required' | 'required_non_negative' | 'non_negative' | 'positive' | CodeError['code'];

/** A refusal: the field and the code, plus the id of the message the screen shows (QG-07, QG-15). */
export type PersonalFoodProblem = Invalid<PersonalFoodField> & {
  code: PersonalFoodCode;
  messageKey: PersonalFoodMessageKey;
};

/** The values per 100 g or per 100 mL as typed ("37,5" or "37.5"); an empty macro is not entered (BR-008). */
export type PersonalFoodDraft = {
  name: string;
  /** null until chosen (D-301). */
  basis: PersonalFoodBasis | null;
  /** null until chosen (D-302). */
  energyUnit: EnergyUnit | null;
  energyValue: string;
  proteinPerBasis: string;
  fatPerBasis: string;
  carbohydratePerBasis: string;
  /** The printed product code (Task 291); left out or empty is no code. Checked as typed, never trimmed. */
  code?: string;
};

/** A checked personal food, ready for `savePersonalFood` (C-FO-60). A macro that was not entered is absent, never 0. */
export type PersonalFoodValues = {
  name: string;
  basis: PersonalFoodBasis;
  energyUnit: EnergyUnit;
  energyValue: Decimal;
  proteinPerBasis?: Decimal;
  fatPerBasis?: Decimal;
  carbohydratePerBasis?: Decimal;
  code?: string;
};

const ZERO = '0' as Decimal;
const MACRO_FIELDS = ['proteinPerBasis', 'fatPerBasis', 'carbohydratePerBasis'] as const;

/** The message key ids of the screen task, one per field and code. The texts are added there, in Romanian, through `t()`. */
export type PersonalFoodMessageKey =
  | 'food.personal.name.required'
  | 'food.personal.basis.required'
  | 'food.personal.energyUnit.required'
  | 'food.personal.energyValue.required_non_negative'
  | 'food.personal.proteinPerBasis.non_negative'
  | 'food.personal.fatPerBasis.non_negative'
  | 'food.personal.carbohydratePerBasis.non_negative'
  | 'food.personal.portionQuantity.positive'
  | `food.personal.code.${CodeError['code']}`;

const problem = (
  field: PersonalFoodField,
  code: PersonalFoodCode,
  messageKey: PersonalFoodMessageKey,
): PersonalFoodProblem => ({ kind: 'invalid', field, code, messageKey });

const MACRO_KEY: Record<(typeof MACRO_FIELDS)[number], PersonalFoodMessageKey> = {
  proteinPerBasis: 'food.personal.proteinPerBasis.non_negative',
  fatPerBasis: 'food.personal.fatPerBasis.non_negative',
  carbohydratePerBasis: 'food.personal.carbohydratePerBasis.non_negative',
};

/**
 * C-FO-60 input check: the form's raw values become `PersonalFoodValues`, or every failing rule is returned. A missing
 * basis or unit, a missing or negative energy value and a negative macro are refused; nothing is repaired or clamped.
 */
export function validatePersonalFood(draft: PersonalFoodDraft): Result<PersonalFoodValues, PersonalFoodProblem[]> {
  const problems: PersonalFoodProblem[] = [];
  const name = draft.name.trim();
  if (name === '') problems.push(problem('name', 'required', 'food.personal.name.required'));
  if (draft.basis === null) problems.push(problem('basis', 'required', 'food.personal.basis.required'));
  if (draft.energyUnit === null) problems.push(problem('energyUnit', 'required', 'food.personal.energyUnit.required'));
  const energy = readDecimal(draft.energyValue);
  if (energy === null || compareDecimals(energy, ZERO) < 0)
    problems.push(problem('energyValue', 'required_non_negative', 'food.personal.energyValue.required_non_negative'));
  const macros: Partial<Record<(typeof MACRO_FIELDS)[number], Decimal>> = {};
  for (const field of MACRO_FIELDS) {
    const raw = draft[field].trim();
    if (raw === '') continue;
    const value = readDecimal(raw);
    if (value === null || compareDecimals(value, ZERO) < 0)
      problems.push(problem(field, 'non_negative', MACRO_KEY[field]));
    else macros[field] = value;
  }
  const code = draft.code ?? '';
  if (code !== '') {
    const checked = validateCode(code);
    if (!checked.ok) problems.push(problem('code', checked.error.code, `food.personal.code.${checked.error.code}`));
  }
  if (problems.length > 0 || draft.basis === null || draft.energyUnit === null || energy === null) return err(problems);
  return ok({
    name,
    basis: draft.basis,
    energyUnit: draft.energyUnit,
    energyValue: energy,
    ...macros,
    ...(code === '' ? {} : { code }),
  });
}

/** The energy of a portion, unrounded, in the food's own unit (BR-003: never converted). */
export type PersonalFoodPortion = { energyUnit: EnergyUnit; energyValue: Decimal };

/**
 * The energy of a portion: the value per 100 g (or 100 mL) times the quantity over 100, in exact decimal arithmetic
 * (C-FO-09, BR-001). `portionQuantity` is in the food's measure (g for per_100_g, mL for per_100_ml). A missing basis, a
 * negative value or a zero portion is a typed refusal. The unit stays the food's own; kJ and kcal are never combined.
 */
export function personalFoodPortion(
  food: Pick<PersonalFoodValues, 'energyUnit' | 'energyValue'> & { basis: PersonalFoodBasis | null },
  portionQuantity: Decimal | null,
): Result<PersonalFoodPortion, PersonalFoodProblem> {
  const energy = computePortionEnergy({
    labelEnergyValue: food.energyValue,
    basis: food.basis,
    portionQuantity,
  });
  if (!energy.ok) {
    const { field } = energy.error;
    if (field === 'basis') return err(problem('basis', 'required', 'food.personal.basis.required'));
    if (field === 'portionQuantity') {
      return err(problem('portionQuantity', 'positive', 'food.personal.portionQuantity.positive'));
    }
    return err(problem('energyValue', 'required_non_negative', 'food.personal.energyValue.required_non_negative'));
  }
  return ok({ energyUnit: food.energyUnit, energyValue: energy.value });
}
