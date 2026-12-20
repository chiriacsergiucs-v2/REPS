// Task 769 characterization: what backendServer's two read paths answer when the backend door refuses. The function
// path (`callFunction`, here through resumeSet) and the table path (`query`, here through calendarDays) map each refusal
// to a ReadError; a SQL error reads as unauthenticated (the same rule activity-server.test.ts pins). These tests pin
// today's behavior before the strength read-error mapping is merged into one function; they claim it stays the same,
// not that it is right (Question 836).
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ callFunction: vi.fn(), query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
  query: door.query,
}));

const { backendServer } = await import('@reps/domain-strength/data');

const EXERCISE = 'ee000000-0000-4000-8000-000000000001' as Uuid;

const refusals = [
  [{ kind: 'offline' }, { kind: 'offline' }],
  [{ kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
  [{ kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
  [{ kind: 'sql_error', sqlstate: '57014' }, { kind: 'unauthenticated' }],
] as const;

beforeEach(() => {
  door.callFunction.mockReset();
  door.query.mockReset();
});

describe('Task 769 backendServer read errors', () => {
  test.each(refusals)('a function read refused with %j answers %j', async (outcome, expected) => {
    door.callFunction.mockResolvedValue(outcome);
    expect(await backendServer.resumeSet(EXERCISE)).toEqual({ ok: false, error: expected });
  });

  test.each(refusals)('a table read refused with %j answers %j', async (outcome, expected) => {
    door.query.mockResolvedValue({ ok: false, error: outcome });
    expect(await backendServer.calendarDays()).toEqual({ ok: false, error: expected });
  });
});
