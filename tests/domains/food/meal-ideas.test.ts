// Task 314 (C-FO-63, F-117): meal ideas result, message keys and the read, with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import type { MealIdeasError, MealIdeasRequest } from '../../../packages/domain-food/src/model/ideas.ts';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const { mealIdeasMessageKey, mealIdeasResult, MEAL_IDEAS_EMPTY_KEY } =
  await import('../../../packages/domain-food/src/model/ideas.ts');
const { mealIdeasReads } = await import('../../../packages/domain-food/src/data/ideas.ts');

const request: MealIdeasRequest = {
  journalDate: '2026-12-08' as CivilDate,
  limitEnergy: '2000' as Decimal,
  energyUnit: 'kcal',
};
const raw = (title: string) => ({
  id: title,
  title,
  portions: '2',
  energyPerPortion: '350.50',
  energyUnit: 'kcal',
  steps: null,
  ingredients: [{ foodName: 'ovăz', quantity: '40.00', measure: 'g' }],
});
const answer = (body: unknown) => door.callFunction.mockResolvedValue({ kind: 'answer', body });
const found = (ideas: unknown) => ({
  ok: true,
  value: { journalDate: '2026-12-08', energyUnit: 'kcal', remaining: '500.00', ideas, otherUnitRecipes: '1' },
});

beforeEach(() => door.callFunction.mockReset());

describe('mealIdeasReads.getMealIdeas', () => {
  test('passes the day, the limit and the unit and keeps the server order, with canonical decimals', async () => {
    answer(found([raw('B'), raw('A')]));
    const done = await mealIdeasReads.getMealIdeas(request);
    expect(door.callFunction).toHaveBeenCalledWith('food_meal_ideas', {
      p_journal_date: '2026-12-08',
      p_limit_energy: '2000',
      p_energy_unit: 'kcal',
    });
    expect(done.ok && done.value).toMatchObject({ kind: 'ideas', remaining: '500', otherUnitRecipes: 1 });
    expect(done.ok && done.value.kind === 'ideas' && done.value.ideas.map((i) => i.title)).toEqual(['B', 'A']);
    expect(done.ok && done.value.kind === 'ideas' && done.value.ideas[0]).toMatchObject({
      portions: 2,
      energyPerPortion: '350.5',
      steps: [],
      ingredients: [{ foodName: 'ovăz', quantity: '40', measure: 'g' }],
    });
  });

  test.each([[[]], [null]])('an empty list (%j) is the value none, not an error', async (ideas) => {
    answer(found(ideas));
    const done = await mealIdeasReads.getMealIdeas(request);
    expect(done.ok && done.value.kind).toBe('none');
    expect(MEAL_IDEAS_EMPTY_KEY).toBe('food.ideas.empty');
  });

  test.each([
    [
      { kind: 'unit_mismatch', energyUnit: 'kcal', otherUnit: 'kJ' },
      { kind: 'unit_mismatch', energyUnit: 'kcal', otherUnit: 'kJ' },
    ],
    [
      { kind: 'invalid', field: 'limitEnergy', code: 'positive' },
      { kind: 'invalid', field: 'limitEnergy', code: 'positive' },
    ],
    [
      { kind: 'invalid', field: 'journalDate' },
      { kind: 'invalid', field: 'journalDate', code: 'required' },
    ],
    [{ kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    [{ kind: 'invalid', field: 'other' }, { kind: 'unconfirmed' }],
    [{ kind: 'unit_mismatch' }, { kind: 'unconfirmed' }],
  ])('a refusal %j answers %j', async (error, expected) => {
    answer({ ok: false, error });
    expect(await mealIdeasReads.getMealIdeas(request)).toEqual({ ok: false, error: expected });
  });

  test.each([
    [{ kind: 'offline' }, { kind: 'offline' }],
    [{ kind: 'sql_error', sqlstate: 'XX000' }, { kind: 'unconfirmed' }],
  ])('a failed call %j is %j', async (outcome, expected) => {
    door.callFunction.mockResolvedValue(outcome);
    expect(await mealIdeasReads.getMealIdeas(request)).toEqual({ ok: false, error: expected });
  });
});

describe('meal ideas model', () => {
  test('mealIdeasResult is none for no idea', () => {
    const base = { journalDate: request.journalDate, energyUnit: 'kcal' as const, remaining: '0' as Decimal };
    expect(mealIdeasResult({ ...base, otherUnitRecipes: 0 }, []).kind).toBe('none');
  });

  test.each<[MealIdeasError, string]>([
    [{ kind: 'invalid', field: 'journalDate', code: 'x' }, 'food.ideas.invalid.journalDate'],
    [{ kind: 'invalid', field: 'energyUnit', code: 'x' }, 'food.ideas.invalid.energyUnit'],
    [{ kind: 'invalid', field: 'limitEnergy', code: 'x' }, 'food.ideas.invalid.limitEnergy'],
    [{ kind: 'unit_mismatch', energyUnit: 'kcal', otherUnit: 'kJ' }, 'food.ideas.unitMismatch'],
    [{ kind: 'unauthenticated' }, 'food.ideas.unauthenticated'],
    [{ kind: 'offline' }, 'food.ideas.transport'],
    [{ kind: 'unconfirmed' }, 'food.ideas.transport'],
  ])('%j has the message key %s', (error, key) => {
    expect(mealIdeasMessageKey(error)).toBe(key);
  });
});

describe('getMealIdeas filters (Task 326)', () => {
  test('the cook time and cost level are sent only when given', async () => {
    answer(found([]));
    await mealIdeasReads.getMealIdeas({ ...request, maxCookMinutes: 30, maxCostLevel: 'cheap' });
    expect(door.callFunction).toHaveBeenLastCalledWith('food_meal_ideas', {
      p_journal_date: '2026-12-08',
      p_limit_energy: '2000',
      p_energy_unit: 'kcal',
      p_max_cook_minutes: 30,
      p_max_cost_level: 'cheap',
    });
    await mealIdeasReads.getMealIdeas({ ...request, maxCookMinutes: 0 });
    expect(door.callFunction.mock.lastCall?.[1]).toMatchObject({ p_max_cook_minutes: 0 });
    expect(door.callFunction.mock.lastCall?.[1]).not.toHaveProperty('p_max_cost_level');
  });

  test.each([
    ['maxCookMinutes', 'food.ideas.invalid.maxCookMinutes'],
    ['maxCostLevel', 'food.ideas.invalid.maxCostLevel'],
  ] as const)('a refused %s stays typed invalid with its own message', async (field, key) => {
    answer({ ok: false, error: { kind: 'invalid', field, code: 'out_of_range' } });
    const done = await mealIdeasReads.getMealIdeas(request);
    expect(done).toEqual({ ok: false, error: { kind: 'invalid', field, code: 'out_of_range' } });
    expect(!done.ok && mealIdeasMessageKey(done.error)).toBe(key);
  });
});
