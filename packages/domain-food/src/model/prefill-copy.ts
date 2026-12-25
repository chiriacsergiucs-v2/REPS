// C-FO-12 prefillCopy (F-032; D-340, BR-014, D-306): a draft for the label form with every input of the source, the
// destination date set to today and `copiedFrom` set to the source; the portion and preparation state carry a
// "Copied from <date>" marker. Nothing is written: the entry exists only after an explicit Save.
import type { CivilDate } from '@reps/shared/time';
import { NUTRIENT_KEYS, perBasisField, type NutrientDraft } from './nutrients.ts';
import type { FoodEntry } from './types.ts';
import { BASIS_MEASURE, type LabelEntryDraft, type MacroValues } from './validate.ts';

/** Decimal text as the form shows it: ro-RO comma (ADR-014); the form accepts both separators. */
const asTyped = (value: string | null): string => (value === null ? '' : value.replace('.', ','));

export type CopyDraft = {
  draft: LabelEntryDraft;
  copiedFromDate: CivilDate;
  /** The fields that show "Copied from <date>" (D-340). */
  markers: ReadonlyArray<'portionQuantity' | 'preparationState'>;
};

/** The nutrient fields of a saved entry as the form shows them (F-094); only entered values appear. */
function nutrientsOf(entry: FoodEntry): NutrientDraft {
  const draft: NutrientDraft = {};
  for (const key of NUTRIENT_KEYS) {
    const value = entry[perBasisField(key)];
    if (value !== null) draft[key] = asTyped(value);
  }
  return draft;
}

/** The macro values the entry carries, unchanged; the form does not show them (Task 772). */
function macrosOf(entry: FoodEntry): MacroValues {
  const macros: MacroValues = {};
  if (entry.proteinPerBasis !== null) macros.proteinPerBasis = entry.proteinPerBasis;
  if (entry.fatPerBasis !== null) macros.fatPerBasis = entry.fatPerBasis;
  if (entry.carbohydratePerBasis !== null) macros.carbohydratePerBasis = entry.carbohydratePerBasis;
  return macros;
}

/**
 * An energy-only source has no label basis: the copy keeps its value and unit and leaves the basis unchosen, so the
 * client states what the number refers to (D-301; no basis is inferred).
 */
export function prefillCopy(source: FoodEntry, today: CivilDate): CopyDraft {
  const basis = source.basis === 'whole_portion' ? null : source.basis;
  return {
    draft: {
      route: 'copy',
      foodName: source.foodName ?? '',
      labelEnergyValue: asTyped(source.labelEnergyValue),
      energyUnit: source.energyUnit,
      basis,
      preparationState: source.preparationState ?? 'not_stated',
      weighedPrepared: false,
      portionQuantity: asTyped(source.portionQuantity),
      portionMeasure: basis === null ? null : (source.portionMeasure ?? BASIS_MEASURE[basis]),
      journalDate: today,
      entryZone: source.entryZone,
      copiedFrom: source.id,
      nutrients: nutrientsOf(source),
      macros: macrosOf(source),
    },
    copiedFromDate: source.journalDate,
    markers: ['portionQuantity', 'preparationState'],
  };
}

/** The edit form of a saved label entry (SCR-012 edit mode, C-FO-02): its stored inputs, its own date. */
export function draftFromEntry(entry: FoodEntry): LabelEntryDraft {
  const basis = entry.basis === 'whole_portion' ? null : entry.basis;
  return {
    route: entry.route === 'copy' ? 'copy' : 'manual',
    foodName: entry.foodName ?? '',
    labelEnergyValue: asTyped(entry.labelEnergyValue),
    energyUnit: entry.energyUnit,
    basis,
    preparationState: entry.preparationState ?? 'not_stated',
    weighedPrepared: false,
    portionQuantity: asTyped(entry.portionQuantity),
    portionMeasure: entry.portionMeasure,
    journalDate: entry.journalDate,
    entryZone: entry.entryZone,
    copiedFrom: entry.copiedFrom,
    nutrients: nutrientsOf(entry),
    macros: macrosOf(entry),
  };
}

/**
 * The macro values are per the basis they were read on and the form does not show them: on another basis they would be
 * wrong, so none is saved; back on that basis they return.
 */
export function macrosOnBasis(
  origin: Pick<LabelEntryDraft, 'basis' | 'macros'>,
  basis: LabelEntryDraft['basis'],
): MacroValues {
  return basis === origin.basis ? (origin.macros ?? {}) : {};
}
