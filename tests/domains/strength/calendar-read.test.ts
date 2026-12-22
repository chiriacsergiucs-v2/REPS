// Task 881: calendarDays asks the database for one month only.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { CivilMonth } from '@reps/shared/time';

const door = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
}));

const { backendServer } = await import('@reps/domain-strength/data');

beforeEach(() => door.query.mockReset().mockResolvedValue({ ok: true, value: [] }));

describe('backendServer.calendarDays', () => {
  test.each([
    ['2026-12', '2026-12-31'],
    ['2026-02', '2026-02-28'],
    ['2028-02', '2028-02-29'],
    ['2026-04', '2026-04-30'],
  ])('%s is bounded to the days of that month', async (month, last) => {
    await backendServer.calendarDays(month as CivilMonth);
    expect(door.query).toHaveBeenCalledTimes(1);
    expect(door.query.mock.calls[0]?.[0]).toBe('strength_calendar_days');
    expect(door.query.mock.calls[0]?.[3]).toEqual({ column: 'session_date', from: `${month}-01`, to: last });
  });
});
