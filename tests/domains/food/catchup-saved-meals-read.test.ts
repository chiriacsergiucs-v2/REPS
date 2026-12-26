// Audit batch B043 (P6-19), the embedded list read: only the own meals, oldest first, each with its lines in position
// order whatever order the server sent them in.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
}));

const { foodSavedMeals } = await import('../../../packages/domain-food/src/data/saved-meals.ts');

const ME = 'me' as AccountId;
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
const meal = (id: string, createdAt: string, lines: unknown[], clientId: string = ME) => ({
  id,
  clientId,
  name: id,
  revision: '1',
  createdAt,
  lines,
});

describe('foodSavedMeals.listSavedMeals', () => {
  test('meals come oldest first and lines per meal in position order', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        meal('b', '2026-12-02T00:00:00Z', [line(2, 'b2'), line(1, 'b1')]),
        meal('a', '2026-12-01T00:00:00Z', [line(3, 'a3'), line(1, 'a1'), line(2, 'a2')]),
        meal('x', '2026-12-01T00:00:00Z', [], 'other'),
      ],
    });
    const done = await foodSavedMeals.listSavedMeals({ accountId: ME });
    expect(done.ok && done.value.map((m) => [m.id, m.lines.map((l) => l.foodName)])).toEqual([
      ['a', ['a1', 'a2', 'a3']],
      ['b', ['b1', 'b2']],
    ]);
    expect(done.ok && done.value[0]?.lines[0]).not.toHaveProperty('position');
  });
});
