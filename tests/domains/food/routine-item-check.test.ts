// The routine editor's check for both apps: every refused field is reported at once (audit P3-14).
import { describe, expect, test } from 'vitest';
import { validateRoutineItem } from '@reps/domain-food';

const draft = { energy: '1200,5', unit: 'kcal', basis: 'per_100g', portion: '150', days: new Set([3, 1]) } as never;

describe('validateRoutineItem', () => {
  test('a filled draft gives canonical values and sorted weekdays', () => {
    expect(validateRoutineItem(draft)).toEqual({
      ok: true,
      value: {
        labelEnergyValue: '1200.5',
        energyUnit: 'kcal',
        basis: 'per_100g',
        portionQuantity: '150',
        weekdays: [1, 3],
      },
    });
  });

  test('every refused field is reported', () => {
    expect(validateRoutineItem({ energy: '-1', unit: null, basis: null, portion: '0', days: new Set() })).toEqual({
      ok: false,
      error: {
        energy: 'form.notNegative',
        unit: 'food.form.unitRequired',
        basis: 'food.form.basisRequired',
        portion: 'food.form.portionPositive',
        days: 'food.routine.needDay',
      },
    });
  });
});
