// The picked-food card of Adaugă aliment (ADR-062): the portion stepper and the macros of the portion.
import { describe, expect, test } from 'vitest';
import { portionMacros, stepPortion } from '@reps/app-core/food-picked';

describe('stepPortion', () => {
  test('steps grams by 10 and servings by 1, and never reaches zero', () => {
    expect(stepPortion('100', 'per_100_g', 1)).toBe('110');
    expect(stepPortion('12,5', 'per_100_ml', -1)).toBe('2,5');
    expect(stepPortion('5', 'per_100_g', -1)).toBe('5');
    expect(stepPortion('2', 'per_serving', -1)).toBe('1');
  });

  test('starts an empty or unreadable portion at one step', () => {
    expect(stepPortion('', 'per_100_g', 1)).toBe('10');
    expect(stepPortion('abc', 'per_serving', 1)).toBe('1');
  });
});

describe('portionMacros', () => {
  const draft = { basis: 'per_100_g', portionQuantity: '200', macros: { proteinPerBasis: '10' } } as never;

  test('gives the portion grams of each macro the food carries', () => {
    expect(portionMacros(draft)).toEqual(['Proteine: 20 g']);
  });

  test('is empty without a portion', () => {
    expect(
      portionMacros({ basis: 'per_100_g', portionQuantity: '', macros: { proteinPerBasis: '10' } } as never),
    ).toEqual([]);
  });
});
