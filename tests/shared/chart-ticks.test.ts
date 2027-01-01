// The value axis of LineChart (UI audit 2027-01-01): about four round steps of 1, 2, 2.5 or 5 times a power of ten, never
// finer than the shown precision; from 0, or near the lowest value when the series sits in the upper half.
import { describe, expect, test } from 'vitest';
import { axisTicks } from '@reps/shared/chart';

describe('axisTicks', () => {
  test('a series that starts low is drawn from 0 in round steps', () => {
    expect(axisTicks(100, 2500)).toEqual([0, 1000, 2000, 3000]);
  });

  test('a series in the upper half starts near its lowest value', () => {
    expect(axisTicks(80, 84)).toEqual([80, 81, 82, 83, 84]);
  });

  test('a step is never finer than the shown precision', () => {
    expect(axisTicks(0, 2)).toEqual([0, 1, 2]);
    expect(axisTicks(0, 2, 0.1)).toEqual([0, 0.5, 1, 1.5, 2]);
  });

  test('a flat or empty series still has two ticks', () => {
    expect(axisTicks(0, 0)).toEqual([0, 1]);
    expect(axisTicks(5, 5)).toEqual([0, 2, 4, 6]);
  });

  test('values below zero keep the zero line', () => {
    expect(axisTicks(-4, 4)).toEqual([-4, -2, 0, 2, 4]);
  });
});
