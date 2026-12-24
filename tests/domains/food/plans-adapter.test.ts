// Task 171 (PT-232; F-109; C-FO-81, C-FO-82, C-FO-84): the plans adapter with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import type { MealPlanError, MealPlanInput } from '@reps/domain-food';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { foodPlans } = await import('@reps/domain-food');

const ME = 'acc-1' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };

const item = (position: number, portion: string) => ({
  id: `item-${position}` as Uuid,
  locked: position === 2,
  position,
  weekday: position,
  mealSlotId: 'slot' as Uuid,
  recipeId: 'recipe' as Uuid,
  foodId: null,
  portion,
});
const planRow = (id: string, weekStart: string, status = 'draft', clientId = ME) => ({
  id: id as Uuid,
  clientId,
  weekStart,
  status,
  source: 'self',
  plannedSlots: [{ weekday: 1, mealSlotId: 'slot' as Uuid }],
  items: [item(2, '80.00'), item(1, '250.50')],
  createdAt: '2026-12-01T00:00:00+00:00',
  updatedAt: null,
  revision: 1,
});
const input: MealPlanInput = {
  weekStart: '2026-12-07' as CivilDate,
  items: [{ weekday: 1, mealSlotId: 'slot' as Uuid, recipeId: 'recipe' as Uuid, portion: '250' as Decimal }],
};

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
});

describe('foodPlans reads', () => {
  test('own plans only, oldest week first, items in position order with canonical portions', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        planRow('a', '2026-12-07'),
        planRow('b', '2026-12-14', 'active'),
        planRow('x', '2026-12-07', 'draft', 'o' as AccountId),
      ],
    });
    const done = await foodPlans.listPlans({ accountId: ME });
    expect(door.query.mock.calls.map((c) => [c[0], c[2]])).toEqual([['food_meal_plans', { client_id: ME }]]);
    expect(done.ok && done.value.map((p) => [p.id, p.status])).toEqual([
      ['a', 'draft'],
      ['b', 'active'],
    ]);
    expect(done.ok && done.value[0]?.items.map((i) => [i.weekday, i.portion])).toEqual([
      [1, '250.5'],
      [2, '80'],
    ]);
    expect(done.ok && done.value[0]?.items.map((i) => [i.id, i.locked])).toEqual([
      ['item-1', false],
      ['item-2', true],
    ]);
    expect(door.query.mock.calls[0]?.[1]).toContain('food_meal_plan_items(id,locked,');
    expect(door.query.mock.calls[0]?.[1]).toContain('plannedSlots:planned_slots');
    expect(done.ok && done.value[0]?.plannedSlots).toEqual([{ weekday: 1, mealSlotId: 'slot' }]);
    expect(done.ok && done.value[0]?.items[0]).not.toHaveProperty('position');
  });

  test('a failed read is a read error, not an empty list', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    expect((await foodPlans.listPlans({ accountId: ME })).ok).toBe(false);
  });
});

describe('foodPlans writes', () => {
  test('a save sends the input under the caller operation id, and a retry sends the same', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    door.runCommand.mockResolvedValueOnce({ ok: true, value: planRow('a', '2026-12-07') });
    expect(await foodPlans.savePlan(input, opts)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    const done = await foodPlans.savePlan(input, opts);
    expect(done.ok && done.value.items[0]?.portion).toBe('250.5');
    expect(door.runCommand.mock.calls[0]).toEqual(['food_save_plan', { p_plan: input }, opts]);
    expect(door.runCommand.mock.calls[1]).toEqual(door.runCommand.mock.calls[0]);
  });

  test('a failed save answers its typed error, a stale one with the plan read like any other', async () => {
    const refused = { kind: 'invalid', field: 'portion', code: 'positive', line: 1 } satisfies MealPlanError;
    door.runCommand.mockResolvedValueOnce({ ok: false, error: refused });
    expect(await foodPlans.savePlan(input, opts)).toEqual({ ok: false, error: refused });
    door.runCommand.mockResolvedValueOnce({
      ok: false,
      error: { kind: 'stale_revision', currentRevision: 2, current: planRow('a', '2026-12-07') },
    });
    const stale = await foodPlans.savePlan(input, opts);
    expect(!stale.ok && stale.error.kind === 'stale_revision' && stale.error.current.items[0]?.portion).toBe('250.5');
  });

  test('activate sends the plan id and base revision', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: true, value: planRow('a', '2026-12-07', 'active') });
    const ref = { planId: 'a' as Uuid, baseRevision: 1 };
    const done = await foodPlans.activatePlan(ref, opts);
    expect(done.ok && done.value.status).toBe('active');
    expect(door.runCommand.mock.calls[0]).toEqual(['food_activate_plan', { p_input: ref }, opts]);
  });
});
