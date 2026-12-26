// Audit B040 P1-74: the `current` item of a stale_revision answer is mapped like a saved item.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  runCommand: door.runCommand,
}));

const { foodRoutineItems } = await import('../../../packages/domain-food/src/data/routine-items.ts');

describe('P1-74 stale routine item', () => {
  test('current has canonical decimals, number weekdays and revision', async () => {
    door.runCommand.mockResolvedValue({
      ok: false,
      error: {
        kind: 'stale_revision',
        current: {
          id: 'i',
          labelEnergyValue: '1200.50',
          portionQuantity: '1000.00',
          weekdays: ['1', '3'],
          revision: '4',
        },
      },
    });
    const done = await foodRoutineItems.saveRoutineItem({} as never, {
      operationId: 'op' as OperationId,
      accountId: 'a' as AccountId,
    });
    expect(!done.ok && done.error.kind === 'stale_revision' && done.error.current).toMatchObject({
      labelEnergyValue: '1200.5',
      portionQuantity: '1000',
      weekdays: [1, 3],
      revision: 4,
    });
  });
});
