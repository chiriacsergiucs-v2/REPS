// Audit batch B043 (P6-19): listSavedMeals reads the meals with their lines embedded in one query; the lines come back
// per meal in position order, the meals oldest first, and a failed read is a typed error.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';
import { foodSavedMeals } from '../../../packages/domain-food/src/data/saved-meals.ts';

const door = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@reps/backend', async (original) => ({ ...(await original<object>()), query: door.query }));

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const line = (position: number, foodName: string) => ({
  position,
  foodName,
  labelEnergyValue: '60.00',
  energyUnit: 'kcal',
  basis: 'per_100_g',
  preparationState: 'not_stated',
  portionQuantity: '150.00',
  portionMeasure: 'g',
  energyValue: '90.0000',
});
const meal = (id: string, createdAt: string, lines: unknown[], clientId: string = ACCOUNT) => ({
  id,
  clientId,
  name: id,
  revision: 1,
  createdAt,
  lines,
});

beforeEach(() => door.query.mockReset());

describe('P6-19 saved meal list read', () => {
  test('lines are ordered by position inside their own meal, meals oldest first, one read', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        meal('b', '2026-12-02T08:00:00Z', [line(2, 'b2'), line(1, 'b1')]),
        meal('a', '2026-12-01T08:00:00Z', [line(10, 'a10'), line(2, 'a2'), line(1, 'a1')]),
        meal('x', '2026-12-01T09:00:00Z', [line(1, 'x1')], 'bbbbbbbb-0000-4000-8000-000000000002'),
      ],
    });
    const done = await foodSavedMeals.listSavedMeals({ accountId: ACCOUNT });
    expect(done.ok && done.value.map((m) => [m.id, m.lines.map((l) => l.foodName)])).toEqual([
      ['a', ['a1', 'a2', 'a10']],
      ['b', ['b1', 'b2']],
    ]);
    expect(done.ok && done.value[0]?.lines[0]).not.toHaveProperty('position');
    expect(door.query).toHaveBeenCalledTimes(1);
    expect(door.query.mock.calls[0]?.[0]).toBe('food_saved_meals');
    expect(door.query.mock.calls[0]?.[1]).toContain('lines:food_saved_meal_lines(position,');
  });

  test('a failed read is an error, never an empty list', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'unconfirmed' } });
    expect((await foodSavedMeals.listSavedMeals({ accountId: ACCOUNT })).ok).toBe(false);
  });
});
