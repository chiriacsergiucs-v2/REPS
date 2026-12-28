// Task 933: what the EFSA rows answer for an age and sex, and the day's totals from the catalog's values per 100 g.
import { describe, expect, test } from 'vitest';
import { micronutrientTotals, parseAge, referenceAnswer, type FoodEntry, type ReferenceRow } from '@reps/domain-food';

const row = (nutrient: string, sex: string, cells: Record<string, unknown>, over = {}): ReferenceRow => ({
  nutrient,
  population: 'Adults',
  ageFrom: 18,
  ageTo: 99,
  ageUnit: 'y',
  sex,
  cells,
  ...over,
});
const fibre = row('Dietary Fibre', 'Male/Female', { AIs: 25, 'AIs Unit': 'g/day' });
const iron = [
  row('Iron', 'Female', { PRIs: 16, 'PRIs Unit': 'mg/day' }),
  row('Iron', 'Male', { PRIs: 11, 'PRIs Unit': 'mg/day' }),
];

describe('parseAge', () => {
  test.each([
    ['30', 30],
    [' 7 ', 7],
    ['0', null],
    ['1000', null],
    ['30,5', null],
    ['', null],
  ] as const)('%j is %j', (raw, age) => expect(parseAge(raw)).toBe(age));
});

describe('referenceAnswer', () => {
  test('nothing is assumed about age or sex', () => {
    expect(referenceAnswer([fibre], 'fibre', { age: null, sex: null })).toEqual({ kind: 'need_age' });
    expect(referenceAnswer(iron, 'iron_mg', { age: 30, sex: null })).toEqual({ kind: 'need_sex' });
  });

  test('sex is asked only when it changes the answer', () => {
    const same = [
      row('Dietary Fibre', 'Female', { AIs: 25, 'AIs Unit': 'g/day' }),
      row('Dietary Fibre', 'Male', { AIs: 25, 'AIs Unit': 'g/day' }),
    ];
    expect(referenceAnswer(same, 'fibre', { age: 30, sex: null })).toMatchObject({ kind: 'value', value: 25 });
  });

  test('the value is the row of the age and sex, in its own unit', () => {
    expect(referenceAnswer([fibre], 'fibre', { age: 30, sex: null })).toEqual({
      kind: 'value',
      value: 25,
      unit: 'g',
      intake: 'adequate_intake',
    });
    expect(referenceAnswer(iron, 'iron_mg', { age: 30, sex: 'male' })).toMatchObject({ value: 11, unit: 'mg' });
  });

  test('a value is shown in the unit of the day total', () => {
    const sodium = row('Sodium', 'Male/Female', { SSI: 2, 'SSI Unit': 'g/day' });
    const fluoride = row('Fluoride', 'Male/Female', { AIs: 2.9, 'AIs Unit': 'mg/day' });
    const profile = { age: 30, sex: null };
    expect(referenceAnswer([sodium], 'sodium', profile)).toMatchObject({ value: 2000, unit: 'mg' });
    expect(referenceAnswer([fluoride], 'fluoride_ug', profile)).toMatchObject({ value: 2900, unit: 'ug' });
  });

  test('no value outside the ages, for another unit, per energy or with two rows', () => {
    const profile = { age: 30, sex: null };
    expect(referenceAnswer([fibre], 'fibre', { age: 10, sex: null })).toEqual({ kind: 'none' });
    const grams = row('Dietary Fibre', 'Male/Female', { AIs: 25, 'AIs Unit': 'g/kg bw per day' });
    expect(referenceAnswer([grams], 'fibre', profile)).toEqual({ kind: 'none' });
    const perMj = row('Thiamin', 'Male/Female', { PRIs: 0.1, 'PRIs Unit': 'mg/MJ' });
    expect(referenceAnswer([perMj], 'vitamin_b1_mg', profile)).toEqual({ kind: 'per_energy' });
    expect(referenceAnswer([fibre, fibre], 'fibre', profile)).toEqual({ kind: 'several' });
  });
});

describe('micronutrientTotals', () => {
  const entry = (over: Record<string, unknown>) =>
    ({ catalogProductId: 'p1', basis: 'per_100_g', portionQuantity: '150', ...over }) as unknown as FoodEntry;

  test('only a catalog entry per 100 g counts, and the others are counted as without', () => {
    const products = new Map([['p1', { iron_mg: 2 }]]);
    const entries = [entry({}), entry({ basis: 'per_serving' }), entry({ catalogProductId: null })];
    expect(micronutrientTotals(entries, products)).toEqual([
      { key: 'iron_mg', total: '3', entriesWithValue: 1, entriesWithout: 2 },
    ]);
  });

  test('a nutrient nobody states is left out, not zero', () => {
    expect(micronutrientTotals([entry({})], new Map())).toEqual([]);
  });
});
