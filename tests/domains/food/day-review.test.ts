// Task 233 (F-039 day review; ADR-037; C-FO-66, C-FO-67): the reviewed state comes only from the database read, which
// compares the day's fingerprint with the one stored on the mark; failures are typed values; the trainer path has the
// authorized read and nothing else (BR-046). Fake door.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { foodDayReviews, foodTrainerDayReviews, isDayReviewed, type DayReview } from '@reps/domain-food';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn(), query: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
  query: door.query,
}));

const CLIENT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OTHER = 'aaaaaaaa-0000-4000-8000-000000000002' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const DATE = '2026-12-14' as CivilDate;
const review: DayReview = { clientId: CLIENT, journalDate: DATE, reviewedAt: '2026-12-14T20:00:00.000Z' as Instant };
const answer = (body: unknown): RpcOutcome => ({ kind: 'answer', body });
/** The row as the database sends it (timestamptz with an offset). */
const wire = { clientId: CLIENT, journalDate: DATE, reviewedAt: '2026-12-14T20:00:00+00:00' };

const reads = [
  ['owner', (clientId: AccountId) => foodDayReviews.getDayReview({ clientId, date: DATE })],
  ['trainer', (clientId: AccountId) => foodTrainerDayReviews.getClientDayReview({ clientId, date: DATE })],
] as const;

beforeEach(() => {
  door.callFunction.mockReset();
  door.query.mockReset();
});
afterEach(() => resetBackendForTests());

describe('Task 233 isDayReviewed', () => {
  const day = { clientId: CLIENT, journalDate: DATE };

  test('a day is reviewed only when the read answered a mark for that client and date', () => {
    expect(isDayReviewed(review, day)).toBe(true);
    expect(isDayReviewed(null, day)).toBe(false);
    expect(isDayReviewed(review, { ...day, clientId: OTHER })).toBe(false);
    expect(isDayReviewed(review, { ...day, journalDate: '2026-12-15' as CivilDate })).toBe(false);
  });

  test('the time of the mark takes no part', () => {
    expect(isDayReviewed({ ...review, reviewedAt: '1999-01-01T00:00:00.000Z' as Instant }, day)).toBe(true);
  });
});

describe('Task 233 day review reads', () => {
  test.each(reads)('the %s read calls only food_get_day_review and maps the mark', async (_who, read) => {
    door.callFunction.mockResolvedValue(answer({ ok: true, value: wire }));
    expect(await read(CLIENT)).toEqual({ ok: true, value: review });
    expect(door.callFunction.mock.calls).toEqual([
      ['food_get_day_review', { p_client_id: CLIENT, p_journal_date: DATE }],
    ]);
    expect(door.query).not.toHaveBeenCalled();
  });

  test.each(reads)('the %s read answers null when the database answers no mark', async (_who, read) => {
    door.callFunction.mockResolvedValue(answer({ ok: true, value: null }));
    expect(await read(CLIENT)).toEqual({ ok: true, value: null });
  });

  test.each<[string, RpcOutcome, unknown]>([
    ['offline', { kind: 'offline' }, { kind: 'offline' }],
    ['unconfirmed', { kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
    ['unauthenticated', { kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    ['a database error', { kind: 'sql_error', sqlstate: '42501' }, { kind: 'unconfirmed' }],
    ['a refused caller', answer({ ok: false, error: { kind: 'unauthenticated' } }), { kind: 'unauthenticated' }],
    [
      'a missing client',
      answer({ ok: false, error: { kind: 'invalid', field: 'clientId', code: 'required' } }),
      { kind: 'invalid', field: 'clientId', code: 'required' },
    ],
    [
      'a missing date',
      answer({ ok: false, error: { kind: 'invalid', field: 'journalDate', code: 'required' } }),
      { kind: 'invalid', field: 'journalDate', code: 'required' },
    ],
  ])('a read answering %s is a typed error', async (_name, outcome, expected) => {
    door.callFunction.mockResolvedValue(outcome);
    for (const [, read] of reads) expect(await read(CLIENT)).toEqual({ ok: false, error: expected });
  });
});

describe('Task 233 setDayReviewed', () => {
  const records = new Map<string, PendingCommand>();
  const original = { ...pendingCommands };
  beforeEach(() => {
    records.clear();
    Object.assign(pendingCommands, {
      put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
      remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
    });
  });
  afterEach(() => Object.assign(pendingCommands, original));

  const run = (outcome: RpcOutcome) => {
    const calls: unknown[] = [];
    const send: Send = async (name, args) => (calls.push([name, args]), outcome);
    const opts = { operationId: OP, accountId: CLIENT, send } as never;
    return { calls, result: foodDayReviews.setDayReviewed({ date: DATE }, opts) };
  };

  test('sends the date and the operation id, never a client id', async () => {
    const { calls, result } = run(answer({ ok: true, value: wire }));
    expect(await result).toEqual({ ok: true, value: review });
    expect(calls).toEqual([['food_set_day_reviewed', { p_journal_date: DATE, p_operation_id: OP }]]);
  });

  test('a server refusal and a lost answer are typed errors', async () => {
    const invalid = { kind: 'invalid', field: 'journalDate', code: 'required' };
    expect(await run(answer({ ok: false, error: invalid })).result).toEqual({ ok: false, error: invalid });
    expect(await run({ kind: 'unconfirmed' }).result).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(records.has(OP)).toBe(false); // never resent: the fingerprint would be taken later;
  });

  test('the trainer has no way to set a mark', () => {
    expect(Object.keys(foodTrainerDayReviews)).toEqual(['getClientDayReview']);
  });
});
