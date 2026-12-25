// Tasks 259 and 268 (F-008 favourite foods, F-104 Food ratings): the adapters with the backend door faked. A mark of a
// soft-deleted personal food is not shown, another account's row is never taken, and the commands name their reference.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { foodFavourites } = await import('../../../packages/domain-food/src/data/favourites.ts');
const { foodRatings } = await import('../../../packages/domain-food/src/data/ratings.ts');

const ME = 'me' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };
const own = { personalFoodId: 'f1' as Uuid };
const catalog = { catalogProductId: 'p1' as Uuid };
const rows = (value: unknown[]) => door.query.mockResolvedValue({ ok: true, value });
const failed = () => door.query.mockResolvedValue({ ok: false, error: { kind: 'offline' } });

const mark = (over: Record<string, unknown>) => ({
  clientId: ME,
  catalogProductId: null,
  personalFoodId: null,
  taggedAt: '2026-12-02T00:00:00+00:00',
  personal: null,
  product: null,
  ...over,
});

beforeEach(() => vi.clearAllMocks());

describe('favourites', () => {
  test('leaves out a soft-deleted personal food and another account, oldest first', async () => {
    rows([
      mark({ personalFoodId: 'kept', personal: { deletedAt: null }, taggedAt: '2026-12-03T00:00:00+00:00' }),
      mark({ personalFoodId: 'gone', personal: { deletedAt: '2026-12-04T00:00:00+00:00' } }),
      mark({ personalFoodId: 'unreadable', personal: null }),
      mark({ personalFoodId: 'theirs', personal: { deletedAt: null }, clientId: 'other' }),
      mark({ catalogProductId: 'p1', taggedAt: '2026-12-01T00:00:00+00:00' }),
    ]);
    const list = await foodFavourites.listFavourites({ accountId: ME });
    expect(list.ok && list.value.map((f) => f.catalogProductId ?? f.personalFoodId)).toEqual(['p1', 'kept']);
    expect(door.query.mock.calls[0]?.[2]).toEqual({ client_id: ME });
  });

  test('a failed read is an error, not an empty list', async () => {
    failed();
    expect((await foodFavourites.listFavourites({ accountId: ME })).ok).toBe(false);
  });

  test('setting sends the reference, the wanted state and the operation id', async () => {
    await foodFavourites.setFavourite({ reference: catalog, on: false }, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_set_favourite',
      { p_reference: catalog, p_on: false },
      { ...opts, overwrites: JSON.stringify(['favourite', catalog]) },
    );
  });
});

describe('ratings', () => {
  test('reads by the reference of the food, and null when there is none', async () => {
    rows([]);
    expect(await foodRatings.getRating({ accountId: ME, reference: catalog })).toEqual({ ok: true, value: null });
    expect(door.query.mock.calls[0]?.[2]).toEqual({ client_id: ME, catalog_product_id: 'p1' });
    rows([{ clientId: ME, rating: 4, personal: { deletedAt: null } }]);
    expect(await foodRatings.getRating({ accountId: ME, reference: own })).toEqual({ ok: true, value: 4 });
    expect(door.query.mock.calls[1]?.[2]).toEqual({ client_id: ME, personal_food_id: 'f1' });
  });

  test("a soft-deleted food and another account's row read as not rated", async () => {
    rows([{ clientId: ME, rating: 4, personal: { deletedAt: '2026-12-04T00:00:00+00:00' } }]);
    expect(await foodRatings.getRating({ accountId: ME, reference: own })).toEqual({ ok: true, value: null });
    rows([{ clientId: 'other', rating: 4, personal: null }]);
    expect(await foodRatings.getRating({ accountId: ME, reference: catalog })).toEqual({ ok: true, value: null });
  });

  test('a failed read is an error and a save sends the rating with its operation id', async () => {
    failed();
    expect((await foodRatings.getRating({ accountId: ME, reference: own })).ok).toBe(false);
    await foodRatings.setRating({ reference: own, rating: 5 }, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'food_set_rating',
      { p_reference: own, p_rating: 5 },
      { ...opts, overwrites: JSON.stringify(['rating', own]) },
    );
  });
});
