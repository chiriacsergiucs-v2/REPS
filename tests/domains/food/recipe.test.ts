// Task 143 (PT-204; PF-004, F-099): the recipe model. Vectors in the style of T-055 (sum unrounded, round once) and
// T-048 (mass and volume are never crossed).
import { describe, expect, test } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { recipeTotals, roundOnce, validateRecipe } from '@reps/domain-food/model';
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

describe('display rounding', () => {
  test('a repeating quotient is rounded once', () => {
    // 10/3 and the exact half 10.5/7 = 1.5.
    expect(roundOnce({ numerator: D('10'), denominator: D('3') }, 1)).toBe('3.3');
    expect(roundOnce({ numerator: D('10.5'), denominator: D('7') }, 0)).toBe('2');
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
