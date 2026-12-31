// The catalog's micronutrients are read in one request for all the asked products.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const door = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
}));

const { foodReferenceReads } = await import('@reps/domain-food');

beforeEach(() => door.query.mockReset());

describe('foodReferenceReads.readMicronutrients', () => {
  test('one read with each product id once, answered by id', async () => {
    door.query.mockResolvedValue({ ok: true, value: [{ id: 'a', micronutrients: { iron: 1 } }] });
    const done = await foodReferenceReads.readMicronutrients(['a', 'b', 'a'] as never);
    expect(door.query.mock.calls).toEqual([['food_catalog_products', 'id,micronutrients', { id: ['a', 'b'] }]]);
    expect(done.ok && [...done.value]).toEqual([['a', { iron: 1 }]]);
  });

  test('no products, no read', async () => {
    const done = await foodReferenceReads.readMicronutrients([]);
    expect(done.ok && done.value.size).toBe(0);
    expect(door.query).not.toHaveBeenCalled();
  });
});
