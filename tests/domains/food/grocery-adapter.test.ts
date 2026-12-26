// Task 166 (C-FO-90 to C-FO-93): the grocery adapter with the backend door faked; a retry carries the same operation id.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { foodGrocery } = await import('@reps/domain-food');

const ME = 'acc' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };
const item = (id: string, quantity: string, position?: number) => ({
  id,
  label: id,
  quantity,
  unit: 'g',
  checked: false,
  recipeId: null,
  ...(position === undefined ? {} : { position }),
});
const stored = (items: unknown[], clientId = ME) => ({ id: 'list', clientId, revision: '3', items });

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
});

describe('foodGrocery', () => {
  test('the own list is read in item order with canonical quantities; a foreign row is not the list', async () => {
    door.query.mockResolvedValue({ ok: true, value: [stored([item('b', '2.50', 2), item('a', '600.00', 1)])] });
    const done = await foodGrocery.readList({ accountId: ME });
    expect(done.ok && done.value?.items.map((i) => [i.id, i.quantity])).toEqual([
      ['a', '600'],
      ['b', '2.5'],
    ]);
    expect(done.ok && done.value?.revision).toBe(3);
    door.query.mockResolvedValue({ ok: true, value: [stored([], 'other' as AccountId)] });
    expect(await foodGrocery.readList({ accountId: ME })).toEqual({ ok: true, value: null });
  });

  test('a retry after an unconfirmed build sends the same command with the same operation id', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    door.runCommand.mockResolvedValueOnce({ ok: true, value: stored([item('a', '1.0')]) });
    const input = { source: 'recipes', recipeIds: ['r' as Uuid] } as never;
    expect((await foodGrocery.buildList(input, opts)).ok).toBe(false);
    const done = await foodGrocery.buildList(input, opts);
    expect(done.ok && done.value.items[0]?.quantity).toBe('1');
    expect(door.runCommand.mock.calls).toEqual([
      ['food_build_grocery_list', { p_input: input }, opts],
      ['food_build_grocery_list', { p_input: input }, opts],
    ]);
  });
});
