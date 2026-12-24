// Task 143 (PT-204; PF-004, F-099): the recipe model. Vectors in the style of T-055 (sum unrounded, round once) and
// T-048 (mass and volume are never crossed).
import { describe, expect, test } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { recipePortion, recipeTotals, roundOnce, validateRecipe } from '@reps/domain-food/model';
import type { RecipeFood } from '@reps/domain-food/model';

const D = (v: string) => v as Decimal;
const food = (energyValue: string, extra: Partial<RecipeFood> = {}): RecipeFood => ({
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: D(energyValue),
  ...extra,
});
const line = (value: RecipeFood, grams: string) => ({ food: value, grams: D(grams) });

const totalsOf = (...lines: ReturnType<typeof line>[]) => {
  const done = recipeTotals(lines);
  if (!done.ok) throw new Error(done.error.code);
  return done.value;
};

describe('recipe totals', () => {
  test('T-055 the batch total is the unrounded sum of the ingredient values', () => {
    const totals = totalsOf(line(food('11.55'), '100'), line(food('11.55'), '100'));
    expect(totals).toEqual({ energyUnit: 'kcal', energyValue: '23.1' });
    expect(totalsOf(line(food('0.4'), '100'), line(food('0.4'), '100')).energyValue).toBe('0.8');
  });

  test('a macro is totalled only when every ingredient has it, never read as 0', () => {
    const totals = totalsOf(
      line(food('100', { proteinPerBasis: D('10'), fatPerBasis: D('1') }), '150'),
      line(food('50', { proteinPerBasis: D('0') }), '33'),
    );
    expect(totals).toEqual({ energyUnit: 'kcal', energyValue: '166.5', protein: '15' });
  });

  test('an empty ingredient list and grams of 0 are typed errors', () => {
    expect(recipeTotals([])).toEqual({ ok: false, error: { kind: 'invalid', field: 'ingredients', code: 'required' } });
    expect(recipeTotals([line(food('1'), '10'), line(food('1'), '0')])).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'grams', code: 'positive', line: 2 },
    });
  });

  test('T-048 a food per 100 mL is never read as grams', () => {
    const done = recipeTotals([line(food('1'), '10'), line(food('60', { basis: 'per_100_ml' }), '200')]);
    expect(done).toEqual({ ok: false, error: { kind: 'invalid', field: 'basis', code: 'mass_only', line: 2 } });
  });

  test('kcal and kJ are never summed', () => {
    const done = recipeTotals([line(food('1'), '10'), line(food('4', { energyUnit: 'kJ' }), '10')]);
    expect(done).toEqual({ ok: false, error: { kind: 'invalid', field: 'energyUnit', code: 'mismatch', line: 2 } });
  });
});

describe('recipe portion of cooked food', () => {
  const totals = totalsOf(line(food('100', { proteinPerBasis: D('10') }), '1000'));

  test('a zero or missing batch weight is a typed error', () => {
    for (const batch of [D('0'), D('-1'), null]) {
      expect(recipePortion(totals, batch, D('100'))).toEqual({
        ok: false,
        error: { kind: 'invalid', field: 'batchWeightGrams', code: 'positive' },
      });
    }
    expect(recipePortion(totals, D('800'), D('0'))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'portionGrams', code: 'positive' },
    });
  });

  test('the result is proportional to the cooked batch weight and rounded once', () => {
    const at = (batch: string, grams: string, places = 0) => {
      const done = recipePortion(totals, D(batch), D(grams));
      if (!done.ok) throw new Error(done.error.code);
      return [done.value.energyValue, done.value.protein].map((a) => a && roundOnce(a, places));
    };
    expect(at('800', '200')).toEqual(['250', '25']);
    expect(at('800', '400')).toEqual(['500', '50']);
    expect(at('1600', '200')).toEqual(['125', '13']);
    expect(at('300', '100', 1)).toEqual(['333.3', '33.3']);
    expect(at('300', '300')).toEqual(['1000', '100']);
  });

  test('a repeating quotient is not rounded before the display rounds it', () => {
    // 3 kcal in a batch of 7 g: 3.5 g of it is exactly 1.5 kcal, which a rounded per gram value would not give.
    const done = recipePortion(totalsOf(line(food('3'), '100')), D('7'), D('3.5'));
    expect(done.ok && roundOnce(done.value.energyValue, 0)).toBe('2');
  });
});

describe('recipe form check', () => {
  const draft = {
    name: ' Ciorbă ',
    batchWeightGrams: '1250,5',
    ingredients: [{ foodId: 'f1' as Uuid, grams: '300,50' }],
  };

  test('typed values come out canonical', () => {
    expect(validateRecipe(draft)).toEqual({
      ok: true,
      value: { name: 'Ciorbă', batchWeightGrams: '1250.5', ingredients: [{ foodId: 'f1', grams: '300.5' }] },
    });
  });

  test('every failing field is reported, with the line of an ingredient', () => {
    const done = validateRecipe({ name: ' ', batchWeightGrams: '', ingredients: [] });
    expect(!done.ok && done.error.map((p) => [p.field, p.code])).toEqual([
      ['name', 'required'],
      ['batchWeightGrams', 'positive'],
      ['ingredients', 'required'],
    ]);
    const lines = validateRecipe({
      ...draft,
      ingredients: [...draft.ingredients, { foodId: 'f2' as Uuid, grams: '0' }],
    });
    expect(!lines.ok && lines.error).toEqual([{ kind: 'invalid', field: 'grams', code: 'positive', line: 2 }]);
  });
});
