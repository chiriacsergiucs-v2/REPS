// The cook time and cost filter rule both apps share (F-116 cook time and cost filters; Tasks 325, 928).
import { describe, expect, test } from 'vitest';
import { matchesTimeCost, mealOptions, NO_TIME_COST } from '@reps/app-core/time-cost';
import { licenceUrl, type Recipe } from '@reps/domain-food';

const recipe = (id: string, cookMinutes: number | null, costLevel: Recipe['costLevel']) =>
  ({ id, name: id, cookMinutes, costLevel }) as Recipe;
const data = {
  recipes: [recipe('quick', 15, 'cheap'), recipe('slow', 45, 'expensive'), recipe('unknown', null, null)],
  foods: [{ id: 'f1', name: 'Măr' }] as never,
};

describe('time and cost filters', () => {
  test('no filter offers every recipe and food', () => {
    expect(mealOptions(data, NO_TIME_COST).map((o) => o.value)).toEqual(['r:quick', 'r:slow', 'r:unknown', 'f:f1']);
  });

  test('a filter drops foods and recipes without the value', () => {
    expect(mealOptions(data, { time: '30', cost: 'any' }).map((o) => o.value)).toEqual(['r:quick']);
    expect(mealOptions(data, { time: 'any', cost: 'medium' }).map((o) => o.value)).toEqual(['r:quick']);
  });

  test('a limit keeps the value at the limit', () => {
    expect(matchesTimeCost({ cookMinutes: 15, costLevel: 'medium' }, { time: '15', cost: 'medium' })).toBe(true);
    expect(matchesTimeCost({ cookMinutes: 16, costLevel: 'cheap' }, { time: '15', cost: 'any' })).toBe(false);
  });
});

test('a licence name maps to its deed, an unknown one to nothing', () => {
  expect(licenceUrl('CC0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
  expect(licenceUrl('CC BY 2.5')).toBe('https://creativecommons.org/licenses/by/2.5/');
  expect(licenceUrl('CC BY-SA 3.0')).toBeNull();
});
