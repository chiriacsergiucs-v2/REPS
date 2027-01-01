// The plan adapter calls left without a test (C-FO-85 to C-FO-89, C-FO-95, C-FO-96), with the backend door faked: each
// sends one command under the caller's operation id, and the reads answer typed values or a read error.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn(), retryCommand: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
  retryCommand: door.retryCommand,
  callFunction: door.callFunction,
}));

const { foodPlans, foodPlanDiary } = await import('@reps/domain-food');

const ME = 'acc' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };
const ref = { planId: 'p' as Uuid, itemId: 'i' as Uuid, baseRevision: 2 };
const row = { id: 'p', revision: '3', items: [] };

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
  door.retryCommand.mockReset();
  door.callFunction.mockReset();
});

describe('plan item commands', () => {
  test.each([
    ['food_lock_plan_item', () => foodPlans.lockItem(ref, opts), ref],
    ['food_unlock_plan_item', () => foodPlans.unlockItem(ref, opts), ref],
    [
      'food_swap_plan_item',
      () => foodPlans.swapItem({ ...ref, recipeId: 'r' as Uuid }, opts),
      { ...ref, recipeId: 'r' },
    ],
  ])('%s sends the reference under the operation id', async (name, send, input) => {
    door.runCommand.mockResolvedValue({ ok: true, value: row });
    const done = await send();
    expect(done.ok && done.value.revision).toBe(3);
    expect(door.runCommand.mock.calls).toEqual([[name, { p_input: input }, opts]]);
  });

  test('adding a day and deleting the plans each send their own command', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: { entries: [], removed: 0 } });
    const day = { planId: 'p' as Uuid, weekday: 2 as const, entryZone: 'Europe/Bucharest' as IanaZone };
    await foodPlanDiary.addDay(day, opts);
    await foodPlans.deletePlans(opts);
    expect(door.runCommand.mock.calls).toEqual([['food_add_plan_day_to_diary', { p_input: day }, opts]]);
    // Deleting is never stored for the next launch: a late resend would delete plans made since.
    expect(door.retryCommand.mock.calls).toEqual([['food_delete_meal_plans', {}, opts.operationId]]);
  });
});

describe('plan item reads', () => {
  test('energy is canonical, and a missing one stays null, never zero', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        { itemId: 'a', energyValue: '420.50', energyUnit: 'kcal' },
        { itemId: 'b', energyValue: null, energyUnit: null },
      ],
    });
    const done = await foodPlans.listItemEnergy({ accountId: ME, planId: 'p' as Uuid });
    expect(done.ok && done.value.map((r) => r.energyValue)).toEqual(['420.5', null]);
    expect(door.query.mock.calls[0]?.[2]).toEqual({ client_id: ME, plan_id: 'p' });
  });

  test('swap candidates answer the recipes, a locked item answers locked, no answer is a read error', async () => {
    const ids = { planId: 'p' as Uuid, itemId: 'i' as Uuid };
    door.callFunction.mockResolvedValueOnce({
      kind: 'answer',
      body: { ok: true, value: { recipes: [{ id: 'r2', name: 'Orez' }] } },
    });
    expect(await foodPlans.listSwapCandidates(ids)).toEqual({ ok: true, value: [{ id: 'r2', name: 'Orez' }] });
    expect(door.callFunction.mock.calls[0]).toEqual(['food_plan_swap_candidates', { p_plan_id: 'p', p_item_id: 'i' }]);
    door.callFunction.mockResolvedValueOnce({ kind: 'answer', body: { ok: false, error: { kind: 'locked' } } });
    expect(await foodPlans.listSwapCandidates(ids)).toEqual({ ok: false, error: { kind: 'locked' } });
    door.callFunction.mockResolvedValueOnce({ kind: 'offline' });
    expect((await foodPlans.listSwapCandidates(ids)).ok).toBe(false);
  });
});
