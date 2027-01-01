// C-FO-84: `listPlans({ weekStart })` reads only that week's plans; without it, every plan of the owner.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(async () => ({ ok: true, value: [] })) }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
}));

const { foodPlans } = await import('@reps/domain-food');
const ME = 'acc-1' as AccountId;

describe('listPlans week filter', () => {
  test.each([
    [
      { accountId: ME, weekStart: '2026-12-07' },
      { client_id: ME, week_start: '2026-12-07' },
    ],
    [{ accountId: ME }, { client_id: ME }],
  ])('%o filters by %o', async (input, filter) => {
    door.query.mockClear();
    expect((await foodPlans.listPlans(input)).ok).toBe(true);
    expect(door.query.mock.calls).toEqual([['food_meal_plans', expect.any(String), filter]]);
  });
});
