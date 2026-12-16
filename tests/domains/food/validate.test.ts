// food model validation (C-FO-10; BR-001..BR-005, BR-013; D-301, D-304, D-305, D-341): the same vectors the server
// refuses (T-057), so Save is enabled only on `ok`. Nothing is clamped or repaired (ADR-012).
import { describe, expect, test } from 'vitest';
import {
  validateFoodEntryInput,
  type EnergyOnlyDraft,
  type LabelEntryDraft,
} from '../../../apps/web/src/domains/food/model/index.ts';

const label = (over: Partial<LabelEntryDraft> = {}): LabelEntryDraft => ({
  route: 'manual',
  foodName: ' Iaurt natural ',
  labelEnergyValue: '60',
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  weighedPrepared: false,
  portionQuantity: '150',
  portionMeasure: null,
  journalDate: '2026-12-08',
  entryZone: 'Europe/Bucharest',
  copiedFrom: null,
  ...over,
});
const fields = (draft: LabelEntryDraft | EnergyOnlyDraft) => {
  const r = validateFoodEntryInput(draft);
  return r.ok ? [] : r.error.map((p) => `${p.field}:${p.code}`);
};

describe('validateFoodEntryInput', () => {
  test('T-044 a complete label draft becomes the input, with the label measure and the trimmed name', () => {
    expect(validateFoodEntryInput(label(), { elapsedMs: 1200 })).toEqual({
      ok: true,
      value: {
        route: 'manual',
        foodName: 'Iaurt natural',
        labelEnergyValue: '60',
        energyUnit: 'kcal',
        basis: 'per_100_g',
        preparationState: 'not_stated',
        portionPreparationState: 'not_stated',
        portionQuantity: '150',
        portionMeasure: 'g',
        journalDate: '2026-12-08',
        entryZone: 'Europe/Bucharest',
        elapsedMs: 1200,
      },
    });
  });

  test('T-046 D-301 no basis: invalid, the basis named; no unit: invalid, the unit named', () => {
    expect(fields(label({ basis: null }))).toEqual(['basis:required']);
    expect(fields(label({ energyUnit: null }))).toEqual(['energyUnit:required']);
  });

  test('T-048 TV-008 a per-100 g label with a mL portion is refused as a measure mismatch', () => {
    expect(fields(label({ labelEnergyValue: '600', portionQuantity: '30', portionMeasure: 'mL' }))).toEqual([
      'portionQuantity:measure_mismatch',
    ]);
  });

  test('T-049 TV-006 an as-sold label with a portion weighed prepared asks for the prepared value', () => {
    expect(fields(label({ labelEnergyValue: '350', preparationState: 'as_sold', weighedPrepared: true }))).toEqual([
      'preparationState:prepared_value_required',
    ]);
  });

  test('T-050 TV-004 an as-sold label with an as-sold portion is valid', () => {
    expect(fields(label({ labelEnergyValue: '350', preparationState: 'as_sold', portionQuantity: '40' }))).toEqual([]);
  });

  test('T-054 TV-014 V missing, non-numeric or negative, P = 0 or negative are refused; V = 0 is valid', () => {
    expect(fields(label({ labelEnergyValue: '' }))).toEqual(['labelEnergyValue:required_non_negative']);
    expect(fields(label({ labelEnergyValue: 'abc' }))).toEqual(['labelEnergyValue:required_non_negative']);
    expect(fields(label({ labelEnergyValue: '-1' }))).toEqual(['labelEnergyValue:required_non_negative']);
    expect(fields(label({ portionQuantity: '0' }))).toEqual(['portionQuantity:positive']);
    expect(fields(label({ portionQuantity: '-5' }))).toEqual(['portionQuantity:positive']);
    expect(fields(label({ labelEnergyValue: '0', basis: 'per_100_ml', portionQuantity: '250' }))).toEqual([]);
  });

  test('UIAC-SCR012-08 "37,5" typed with a comma is 37.5', () => {
    const r = validateFoodEntryInput(label({ labelEnergyValue: '37,5' }));
    expect(r.ok && r.value.labelEnergyValue).toBe('37.5');
  });

  test('T-127 BR-013 an energy-only draft needs the whole-portion confirmation', () => {
    const draft: EnergyOnlyDraft = {
      route: 'energy_only',
      foodName: '',
      labelEnergyValue: '500',
      energyUnit: 'kcal',
      wholePortionConfirmed: false,
      journalDate: '2026-12-08',
      entryZone: 'Europe/Bucharest',
    };
    expect(fields(draft)).toEqual(['wholePortionConfirmed:required']);
    expect(validateFoodEntryInput({ ...draft, wholePortionConfirmed: true })).toEqual({
      ok: true,
      value: {
        route: 'energy_only',
        labelEnergyValue: '500',
        energyUnit: 'kcal',
        basis: 'whole_portion',
        wholePortionConfirmed: true,
        journalDate: '2026-12-08',
        entryZone: 'Europe/Bucharest',
      },
    });
  });

  test('T-057 an impossible date and an unknown zone are refused', () => {
    expect(fields(label({ journalDate: '2026-02-30' }))).toEqual(['journalDate:required']);
    expect(fields(label({ entryZone: 'Mars/Base' }))).toEqual(['entryZone:unknown_zone']);
  });
});
