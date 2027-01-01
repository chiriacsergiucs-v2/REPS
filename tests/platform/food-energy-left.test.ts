// The Astăzi hero (ADR-062): the person's own energy goal minus the day's logged energy, in the goal's unit.
import { describe, expect, test } from 'vitest';
import { energyLeft } from '@reps/app-core/food-energy-left';
import type { FoodGoal } from '@reps/domain-food';

const goal = (value: number, setBy = 'me') =>
  ({
    clientId: 'me',
    setBy,
    effectiveFrom: '2027-01-01',
    energy: { value: String(value), unit: 'kcal' },
  }) as unknown as FoodGoal;
const totals = (kcal: number, entryCount = 1) => ({
  lines: [{ unit: 'kcal' as const, entryCount, totalUnrounded: String(kcal), displayTotal: String(kcal) }],
});
const date = '2027-01-01' as never;

describe('energyLeft', () => {
  test('gives what is left of the own goal and the share used', () => {
    expect(energyLeft({ goals: [goal(2400)], date, totals: totals(1680) as never })).toMatchObject({
      over: false,
      amount: '720',
      fraction: 0.7,
      unit: 'kcal',
    });
  });

  test('says how much is over the goal', () => {
    expect(energyLeft({ goals: [goal(2000)], date, totals: totals(2100) as never })).toMatchObject({
      over: true,
      amount: '100',
    });
  });

  test('is nothing without an own goal or without an entry (AC-F017-05)', () => {
    expect(energyLeft({ goals: [goal(2000, 'trainer')], date, totals: totals(100) as never })).toBeNull();
    expect(energyLeft({ goals: [goal(2000)], date, totals: totals(0, 0) as never })).toBeNull();
  });
});
