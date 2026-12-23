// The pure rules of the food entry form: field messages and the drafts a form starts from.
import type { MessageKey } from '@reps/i18n';
import {
  NUTRIENT_KEYS,
  readDecimal,
  validateFoodEntryInput,
  type EnergyOnlyDraft,
  type FoodEntry,
  type FoodField,
  type LabelEntryDraft,
} from '@reps/domain-food';

/** The message of the first failing rule of a field (screens.md SCR-012 Validation). */
export function problemMessages(draft: LabelEntryDraft | EnergyOnlyDraft): Partial<Record<FoodField, MessageKey>> {
  const checked = validateFoodEntryInput(draft);
  if (checked.ok) return {};
  const out: Partial<Record<FoodField, MessageKey>> = {};
  for (const problem of checked.error) {
    if (out[problem.field]) continue;
    out[problem.field] =
      problem.field === 'labelEnergyValue'
        ? readDecimal(draft.labelEnergyValue) === null
          ? 'form.number'
          : 'form.notNegative'
        : problem.field === 'energyUnit'
          ? 'food.form.unitRequired'
          : problem.field === 'basis'
            ? 'food.form.basisRequired'
            : problem.field === 'preparationState'
              ? 'food.form.needPrepared'
              : problem.field === 'wholePortionConfirmed'
                ? 'food.energy.confirmHint'
                : problem.field === 'portionQuantity'
                  ? problem.code === 'measure_mismatch'
                    ? 'basis' in draft && draft.basis === 'per_100_ml'
                      ? 'food.form.needMl'
                      : 'basis' in draft && draft.basis === 'per_serving'
                        ? 'food.form.needServings'
                        : 'food.form.needGrams'
                    : readDecimal('portionQuantity' in draft ? draft.portionQuantity : '') === null
                      ? 'form.number'
                      : 'food.form.portionPositive'
                  : (NUTRIENT_KEYS as ReadonlyArray<string>).includes(problem.field)
                    ? 'food.nutrient.invalid'
                    : 'error.generic';
  }
  return out;
}

export const emptyLabel = (journalDate: string, entryZone: string): LabelEntryDraft => ({
  route: 'manual',
  foodName: '',
  labelEnergyValue: '',
  energyUnit: null,
  basis: null,
  preparationState: 'not_stated',
  weighedPrepared: false,
  portionQuantity: '',
  portionMeasure: null,
  journalDate,
  entryZone,
  copiedFrom: null,
});

/** The energy form's draft of a saved energy-only entry (its stored value, confirmed as the whole portion). */
export function energyDraftOf(entry: FoodEntry): EnergyOnlyDraft {
  return {
    route: 'energy_only',
    foodName: entry.foodName ?? '',
    labelEnergyValue: entry.labelEnergyValue.replace('.', ','),
    energyUnit: entry.energyUnit,
    wholePortionConfirmed: true,
    journalDate: entry.journalDate,
    entryZone: entry.entryZone,
  };
}
