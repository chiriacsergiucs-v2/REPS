// Task 769 characterization: what backendServer's two read paths answer when the backend door refuses. The function
// path (`callFunction`, here through resumeSet) and the table path (`query`, here through calendarDays) map each refusal
// to a ReadError; a SQL error reads as unconfirmed, never as a sign-out (Task 790, the owner's answer to Question 836;
// the same rule activity-server.test.ts pins).
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Uuid } from '@reps/shared/ids';
import type { CivilMonth } from '@reps/shared/time';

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
  [{ kind: 'sql_error', sqlstate: '57014' }, { kind: 'unconfirmed' }],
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
    expect(await backendServer.calendarDays('2026-12' as CivilMonth)).toEqual({ ok: false, error: expected });
  });
});
