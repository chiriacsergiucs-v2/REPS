// Tasks 259 and 268: the favourite and rating adapters over a replaced backend door. A soft-deleted personal food may
// still have its row: it is not listed as a favourite and reads as not rated. Each write names its command.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { foodFavourites, foodRatings } from '@reps/domain-food';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const ME = 'me' as AccountId;
const opts = { operationId: 'op' as OperationId, accountId: ME };
const rows = (value: unknown[]) => door.query.mockResolvedValue({ ok: true, value });

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset().mockResolvedValue({ ok: true, value: {} });
});

describe('favourite adapter', () => {
  const mark = (personalFoodId: string, deletedAt: string | null, clientId: string = ME) => ({
    clientId,
    catalogProductId: null,
    personalFoodId,
    taggedAt: '2026-12-01',
    personal: { deletedAt },
    product: null,
  });

  test('a soft-deleted personal food and another owner’s row are left out', async () => {
    rows([mark('kept', null), mark('gone', '2026-12-02'), mark('theirs', null, 'other')]);
    const listed = await foodFavourites.listFavourites({ accountId: ME });
    expect(listed.ok && listed.value.map((f) => f.personalFoodId)).toEqual(['kept']);
  });

  test('setting a mark sends the reference and the state', async () => {
    const reference = { catalogProductId: 'p1' as Uuid };
    await foodFavourites.setFavourite({ reference, on: true }, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_set_favourite',
      { p_reference: reference, p_on: true },
      expect.objectContaining(opts),
    );
  });
});

describe('rating adapter', () => {
  const reference = { personalFoodId: 'f1' as Uuid };

  test.each([
    ['a live food', null, 4],
    ['a soft-deleted food', '2026-12-02', null],
  ] as const)('the rating of %s', async (_name, deletedAt, expected) => {
    rows([{ clientId: ME, rating: 4, personal: { deletedAt } }]);
    expect(await foodRatings.getRating({ accountId: ME, reference })).toEqual({ ok: true, value: expected });
  });

  test('setting a rating sends the reference and the value', async () => {
    await foodRatings.setRating({ reference, rating: 5 }, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_set_rating',
      { p_reference: reference, p_rating: 5 },
      expect.objectContaining(opts),
    );
  });
});
