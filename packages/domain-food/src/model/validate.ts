// C-FO-10 validateFoodEntryInput (BR-001..BR-005, BR-010, BR-013; D-301, D-304, D-305, D-341): the form's raw values
// become a FoodEntryInput, or every failing rule is returned. Save is enabled only on `ok`. The server runs the same
// vectors (`private.food_validate`, T-057); this check never replaces it (ADR-012). Nothing is clamped or repaired.
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { isIanaZone, parseCivilDate } from '@reps/shared/time';
import { computePortionEnergy } from './energy.ts';
import { NUTRIENT_KEYS, perBasisField, type NutrientDraft } from './nutrients.ts';
import type {
  Basis,
  EnergyOnlyInput,
  EnergyUnit,
  FoodEntryInput,
  FoodField,
  LabelEntryInput,
  PortionMeasure,
  PreparationState,
} from './types.ts';

/** The label form as typed: numbers are raw text ("37,5" or "37.5"), choices are null until chosen (D-301). */
export type LabelEntryDraft = {
  /** `catalog` = the values of a catalog product the person confirmed (Task 262). */
  route: 'manual' | 'copy' | 'catalog';
  /** The product of route `catalog`. */
  catalogProductId?: Uuid | undefined;
  /** The own food or recipe a `manual` entry is made from (ADR-051). */
  personalFoodId?: Uuid | undefined;
  recipeId?: Uuid | undefined;
  foodName: string;
  labelEnergyValue: string;
  energyUnit: EnergyUnit | null;
  basis: Basis | null;
  preparationState: PreparationState;
  /** "I weighed the portion prepared" (BR-005): only meaningful when the label value is as sold. */
  weighedPrepared: boolean;
  portionQuantity: string;
  /** null = the label's own measure (the default, SCR-012). */
  portionMeasure: PortionMeasure | null;
  journalDate: string;
  entryZone: string;
  copiedFrom: Uuid | null;
  /** The optional nutrient fields (F-094); absent or empty = not entered. */
  nutrients?: NutrientDraft | undefined;
  /**
   * Protein, fat and carbohydrate per basis of a saved entry (for example one logged from a saved meal). The form has
   * no field for them; they are carried unchanged so an edit or a copy does not erase them (Task 772).
   */
  macros?: MacroValues | undefined;
};

/** The three macro values an entry may carry per basis; an absent key is not entered. */
export type MacroValues = Partial<Record<'proteinPerBasis' | 'fatPerBasis' | 'carbohydratePerBasis', Decimal>>;

export type EnergyOnlyDraft = {
  route: 'energy_only';
  foodName: string;
  labelEnergyValue: string;
  energyUnit: EnergyUnit | null;
  wholePortionConfirmed: boolean;
  journalDate: string;
  entryZone: string;
};

export type FoodEntryDraft = LabelEntryDraft | EnergyOnlyDraft;

/** The measure of a label basis (BR-001, BR-004). */
export const BASIS_MEASURE: Record<Basis, PortionMeasure> = {
  per_100_g: 'g',
  per_100_ml: 'mL',
  per_serving: 'serving',
};

const invalid = (field: FoodField, code: string): Invalid<FoodField> => ({ kind: 'invalid', field, code });

/** A typed decimal, or null when it is empty or not a number. */
export function readDecimal(raw: string): Decimal | null {
  const parsed = parseDecimalRo(raw);
  return parsed.ok ? parsed.value : null;
}

/** The portion's state: prepared when the client weighed it prepared, otherwise the label's state (D-305). */
export function portionStateOf(draft: LabelEntryDraft): PreparationState {
  return draft.weighedPrepared ? 'prepared' : draft.preparationState;
}

export function validateFoodEntryInput(
  draft: FoodEntryDraft,
  extras: { elapsedMs?: number } = {},
): Result<FoodEntryInput, Invalid<FoodField>[]> {
  const problems: Invalid<FoodField>[] = [];
  const value = readDecimal(draft.labelEnergyValue);
  if (value === null || value.startsWith('-')) problems.push(invalid('labelEnergyValue', 'required_non_negative'));
  if (draft.energyUnit === null) problems.push(invalid('energyUnit', 'required'));

  let portion: Decimal | null = null;
  if (draft.route === 'energy_only') {
    if (!draft.wholePortionConfirmed) problems.push(invalid('wholePortionConfirmed', 'required'));
  } else {
    if (draft.basis === null) problems.push(invalid('basis', 'required'));
    portion = readDecimal(draft.portionQuantity);
    const energy = computePortionEnergy({
      labelEnergyValue: '0' as Decimal,
      basis: 'per_serving',
      portionQuantity: portion,
    });
    if (!energy.ok) problems.push(invalid('portionQuantity', 'positive'));
    else if (
      draft.basis !== null &&
      draft.portionMeasure !== null &&
      draft.portionMeasure !== BASIS_MEASURE[draft.basis]
    ) {
      problems.push(invalid('portionQuantity', 'measure_mismatch'));
    }
    if (draft.preparationState === 'as_sold' && draft.weighedPrepared) {
      problems.push(invalid('preparationState', 'prepared_value_required'));
    }
    for (const key of NUTRIENT_KEYS) {
      const raw = draft.nutrients?.[key]?.trim() ?? '';
      if (raw === '') continue;
      const parsed = readDecimal(raw);
      if (parsed === null || parsed.startsWith('-')) problems.push(invalid(key, 'non_negative'));
    }
  }
  const date = parseCivilDate(draft.journalDate);
  if (!date.ok) problems.push(invalid('journalDate', 'required'));
  if (!isIanaZone(draft.entryZone)) problems.push(invalid('entryZone', 'unknown_zone'));

  if (problems.length > 0 || value === null || draft.energyUnit === null || !date.ok) return err(problems);
  const name = draft.foodName.trim();
  const common = {
    ...(name ? { foodName: name } : {}),
    labelEnergyValue: value,
    energyUnit: draft.energyUnit,
    journalDate: date.value,
    entryZone: draft.entryZone as FoodEntryInput['entryZone'],
    ...(extras.elapsedMs === undefined ? {} : { elapsedMs: extras.elapsedMs }),
  };
  if (draft.route === 'energy_only') {
    const input: EnergyOnlyInput = {
      ...common,
      route: 'energy_only',
      basis: 'whole_portion',
      wholePortionConfirmed: true,
    };
    return ok(input);
  }
  if (draft.basis === null || portion === null) return err(problems);
  const input: LabelEntryInput = {
    ...common,
    route: draft.route,
    ...(draft.route === 'catalog' && draft.catalogProductId ? { catalogProductId: draft.catalogProductId } : {}),
    ...(draft.route === 'manual' && draft.personalFoodId ? { personalFoodId: draft.personalFoodId } : {}),
    ...(draft.route === 'manual' && draft.recipeId ? { recipeId: draft.recipeId } : {}),
    basis: draft.basis,
    preparationState: draft.preparationState,
    portionPreparationState: portionStateOf(draft),
    portionQuantity: portion,
    portionMeasure: draft.portionMeasure ?? BASIS_MEASURE[draft.basis],
    ...draft.macros,
    ...nutrientValues(draft.nutrients),
    ...(draft.route === 'copy' && draft.copiedFrom ? { copiedFrom: draft.copiedFrom } : {}),
  };
  return ok(input);
}

/** The entered nutrient values as `<nutrient>PerBasis`; an empty field is left out, so the server stores null (D-483). */
function nutrientValues(
  draft: NutrientDraft | undefined,
): Partial<Record<`${(typeof NUTRIENT_KEYS)[number]}PerBasis`, Decimal>> {
  const out: Partial<Record<`${(typeof NUTRIENT_KEYS)[number]}PerBasis`, Decimal>> = {};
  for (const key of NUTRIENT_KEYS) {
    const value = readDecimal(draft?.[key] ?? '');
    if (value !== null) out[perBasisField(key)] = value;
  }
  return out;
}
