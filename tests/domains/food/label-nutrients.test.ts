// Task 981: the nutrient fields filled from a product are per 100 g, and a source's portion text on a button.
import { describe, expect, test } from 'vitest';
import { nutrientsOnBasis, portionText } from '../../../packages/domain-food/src/model/catalog.ts';

const origin = { basis: 'per_100_g', nutrients: { fibre: '2', salt: '1' } } as never;

describe('nutrients on a basis change', () => {
  test('filled values empty on another basis and fill again on the product basis; typed values stay', () => {
    const typed = { fibre: '2', salt: '9' } as never;
    expect(nutrientsOnBasis(origin, 'per_100_ml' as never, typed)).toEqual({ salt: '9' });
    expect(nutrientsOnBasis(origin, 'per_100_g' as never, { salt: '9' } as never)).toEqual({
      fibre: '2',
      salt: '9',
    });
  });

  test('a label loses the repeated weight and says "porție"', () => {
    expect(portionText('1 serving (30 g)')).toBe('1 porție');
    expect(portionText('2 portions/60g')).toBe('2 porții');
    expect(portionText('30 g')).toBe('');
  });
});
