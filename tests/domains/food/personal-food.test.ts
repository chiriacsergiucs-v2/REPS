// Task 140 (C-FO-60, BR-001, BR-003, BR-004, BR-008): validatePersonalFood and personalFoodPortion.
import { describe, expect, test } from 'vitest';
import { personalFoodPortion, validatePersonalFood, type PersonalFoodDraft } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';

const D = (v: string) => v as Decimal;
const draft: PersonalFoodDraft = {
  name: '  Iaurt  ',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '61,5',
  proteinPerBasis: '',
  fatPerBasis: '0',
  carbohydratePerBasis: ' ',
};

describe('validatePersonalFood', () => {
  test('T-044 a filled draft becomes values: trimmed name, comma decimal, an empty macro absent and a typed 0 kept', () => {
    expect(validatePersonalFood(draft)).toStrictEqual({
      ok: true,
      value: { name: 'Iaurt', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '61.5', fatPerBasis: '0' },
    });
  });

  test('T-054 T-056 every missing or negative field is refused with its own message key id', () => {
    const done = validatePersonalFood({
      name: '   ',
      basis: null,
      energyUnit: null,
      energyValue: '-1',
      proteinPerBasis: '-0,5',
      fatPerBasis: 'abc',
      carbohydratePerBasis: '-2',
    });
    expect(done.ok).toBe(false);
    expect(!done.ok && done.error.map((p) => [p.field, p.code, p.messageKey])).toEqual([
      ['name', 'required', 'food.personal.name.required'],
      ['basis', 'required', 'food.personal.basis.required'],
      ['energyUnit', 'required', 'food.personal.energyUnit.required'],
      ['energyValue', 'required_non_negative', 'food.personal.energyValue.required_non_negative'],
      ['proteinPerBasis', 'non_negative', 'food.personal.proteinPerBasis.non_negative'],
      ['fatPerBasis', 'non_negative', 'food.personal.fatPerBasis.non_negative'],
      ['carbohydratePerBasis', 'non_negative', 'food.personal.carbohydratePerBasis.non_negative'],
    ]);
  });

  test('T-054 an empty energy value is refused and a zero energy value is allowed', () => {
    const empty = validatePersonalFood({ ...draft, energyValue: '' });
    expect(!empty.ok && empty.error.map((p) => p.field)).toEqual(['energyValue']);
    expect(validatePersonalFood({ ...draft, energyValue: '0' }).ok).toBe(true);
  });
});

describe('personalFoodPortion', () => {
  const food = { basis: 'per_100_g' as const, energyUnit: 'kcal' as const, energyValue: D('33') };

  test('T-048 portion energy is the value per 100 times the quantity over 100, unrounded', () => {
    expect(personalFoodPortion(food, D('35'))).toEqual({
      ok: true,
      value: { energyUnit: 'kcal', energyValue: '11.55' },
    });
  });

  test('T-053 the unit stays the food own unit: kJ is never converted', () => {
    expect(personalFoodPortion({ ...food, basis: 'per_100_ml', energyUnit: 'kJ' }, D('200'))).toEqual({
      ok: true,
      value: { energyUnit: 'kJ', energyValue: '66' },
    });
  });

  test.each([
    ['a missing basis', { ...food, basis: null }, D('10'), 'basis', 'food.personal.basis.required'],
    ['a zero portion', food, D('0'), 'portionQuantity', 'food.personal.portionQuantity.positive'],
    ['a missing portion', food, null, 'portionQuantity', 'food.personal.portionQuantity.positive'],
    [
      'a negative value',
      { ...food, energyValue: D('-1') },
      D('10'),
      'energyValue',
      'food.personal.energyValue.required_non_negative',
    ],
  ] as const)('T-054 %s is a typed refusal', (_name, input, quantity, field, messageKey) => {
    const done = personalFoodPortion(input, quantity);
    expect(!done.ok && done.error).toMatchObject({ kind: 'invalid', field, messageKey });
  });
});

describe('validatePersonalFood code (Task 291)', () => {
  test('a valid code is kept as typed; an empty or missing one is left out', () => {
    const done = validatePersonalFood({ ...draft, code: '4006381333931' });
    expect(done.ok && done.value.code).toBe('4006381333931');
    for (const code of ['', undefined]) {
      const none = validatePersonalFood({ ...draft, ...(code === undefined ? {} : { code }) });
      expect(none.ok && 'code' in none.value).toBe(false);
    }
  });

  test.each([
    [' 4006381333931', 'not_digits'],
    ['40063813339a1', 'not_digits'],
    [' ', 'not_digits'],
    ['12345', 'bad_length'],
    ['4006381333932', 'bad_check_digit'],
  ])('%j is refused as %s, never trimmed', (code, reason) => {
    const done = validatePersonalFood({ ...draft, code });
    expect(!done.ok && done.error.map((p) => [p.field, p.code, p.messageKey])).toEqual([
      ['code', reason, `food.personal.code.${reason}`],
    ]);
  });
});
