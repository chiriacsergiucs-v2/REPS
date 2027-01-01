// A "delete all" is never stored for the next launch: a late resend would delete rows added since (QG-15).
import { describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({
  runCommand: vi.fn(),
  retryCommand: vi.fn(async () => ({ ok: true, value: { removed: 1 } })),
}));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  runCommand: door.runCommand,
  retryCommand: door.retryCommand,
}));

const { foodGrocery, foodPlans } = await import('@reps/domain-food');
const { bodyData } = await import('@reps/domain-body');

const opts = { operationId: 'op-1' as OperationId, accountId: 'acc' as AccountId };

describe('delete all', () => {
  test.each([
    ['food_delete_meal_plans', () => foodPlans.deletePlans(opts)],
    ['food_delete_grocery_list', () => foodGrocery.deleteList(opts)],
    ['body_delete_all_measurements', () => bodyData.deleteAll(opts)],
    ['body_delete_all_calorie_targets', () => bodyData.deleteAllCalorieTargets(opts)],
  ])('%s is sent without a pending record', async (name, send) => {
    door.retryCommand.mockClear();
    expect((await send()).ok).toBe(true);
    expect(door.retryCommand.mock.calls).toEqual([[name, {}, 'op-1']]);
    expect(door.runCommand).not.toHaveBeenCalled();
  });
});
