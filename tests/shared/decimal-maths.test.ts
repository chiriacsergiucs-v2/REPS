// Tasks 790 and 884 (D-408): canonicalDecimal and the scaled BigInt maths, on negative values and ties.
import { describe, expect, test } from 'vitest';
import {
  addDecimals,
  canonicalDecimal,
  compareDecimals,
  divideRounded,
  fromUnits,
  multiplyDecimals,
  toScaled,
  toUnits,
  type Decimal,
} from '@reps/shared/decimal';

const D = (v: string) => v as Decimal;

describe('canonicalDecimal', () => {
  test.each([
    ['90.00', '90'],
    ['-0.0', '0'],
    ['0.50', '0.5'],
    ['-12.340', '-12.34'],
    ['100', '100'],
    ['0.000', '0'],
  ])('%s is %s', (raw, expected) => {
    expect(canonicalDecimal(raw)).toBe(expected);
  });
});

describe('scaled maths', () => {
  test('toScaled and fromUnits round trip negative values and drop trailing zeros', () => {
    expect(toScaled(D('-0.05'))).toEqual({ units: -5n, scale: 2 });
    expect(fromUnits(-5n, 2)).toBe('-0.05');
    expect(fromUnits(-1200n, 3)).toBe('-1.2');
    expect(fromUnits(0n, 4)).toBe('0');
    expect(fromUnits(7n, 0)).toBe('7');
    expect(() => toScaled(D('1,5'))).toThrow();
  });

  test('toUnits answers null instead of rounding away digits', () => {
    expect(toUnits(D('-1.5'), 2)).toBe(-150n);
    expect(toUnits(D('1.234'), 2)).toBeNull();
  });

  test('add and multiply are exact with mixed scales and signs', () => {
    expect(addDecimals(D('0.1'), D('0.2'))).toBe('0.3');
    expect(addDecimals(D('-1.25'), D('1.25'))).toBe('0');
    expect(addDecimals(D('-2'), D('0.5'))).toBe('-1.5');
    expect(multiplyDecimals(D('-1.5'), D('0.2'))).toBe('-0.3');
    expect(multiplyDecimals(D('-1.5'), D('-4'))).toBe('6');
    expect(multiplyDecimals(D('-3'), D('0'))).toBe('0');
  });

  test('compare orders negative values and equal values of different scale', () => {
    expect(compareDecimals(D('-2'), D('-1.5'))).toBe(-1);
    expect(compareDecimals(D('-1.5'), D('-2'))).toBe(1);
    expect(compareDecimals(D('1.5'), D('1.50'))).toBe(0);
  });

  test.each([
    ['5', '2', 0, '3'],
    ['-5', '2', 0, '-3'],
    ['5', '-2', 0, '-3'],
    ['-5', '-2', 0, '3'],
    ['1', '8', 2, '0.13'],
    ['-1', '8', 2, '-0.13'],
    ['1', '3', 4, '0.3333'],
    ['-1', '1000', 1, '0'],
    ['0.75', '0.5', 0, '2'],
  ])('%s / %s to %i places is %s, half away from zero', (n, d, places, expected) => {
    expect(divideRounded(D(n), D(d), places)).toBe(expected);
  });

  test('division by zero is a programming fault', () => {
    expect(() => divideRounded(D('1'), D('0'), 2)).toThrow();
  });
});
