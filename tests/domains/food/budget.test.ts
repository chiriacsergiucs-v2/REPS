// Task 212 (C-FO-53, C-FO-54; T-216 typed errors): remainingBudget over a week's read result and the foodBudget adapter
// over a fake door. The week starts on Monday (D-334), the remaining budget carries within the week, per-day rounds half
// away from zero (BR-006), kJ is counted apart and never subtracted (BR-003).
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { foodBudget } from '../../../packages/domain-food/src/data/budget.ts';
import { remainingBudget, weekStartOf, type WeekProgress } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const MONDAY = '2026-12-14' as CivilDate;
const D = (v: string) => v as Decimal;
const day = (v: string) => v as CivilDate;

const week = (
  budget: string | null,
  kcal: string | null,
  kj?: { total: string; entryCount: number },
): WeekProgress => ({
  weekStart: MONDAY,
  budget: budget === null ? null : { energyKcal: D(budget), effectiveFrom: MONDAY, revision: 1 },
  subtotals: [
    ...(kcal === null ? [] : [{ unit: 'kcal' as const, total: D(kcal), entryCount: 4 }]),
    ...(kj ? [{ unit: 'kJ' as const, total: D(kj.total), entryCount: kj.entryCount }] : []),
  ],
});

function budgetOf(progress: WeekProgress, today: string) {
  const result = remainingBudget(progress, day(today));
  if (!result.ok) throw new Error(`unexpected ${JSON.stringify(result.error)}`);
  if (result.value.kind !== 'budget') throw new Error('expected a budget');
  return result.value;
}

describe('Task 212 remainingBudget', () => {
  test('a mid-week day counts today to Sunday and shares the remaining budget over them', () => {
    // Wednesday: Wed, Thu, Fri, Sat, Sun = 5 days left.
    expect(budgetOf(week('14000', '5000'), '2026-12-16')).toEqual({
      kind: 'budget',
      remaining: '9000',
      daysLeft: 5,
      perDay: '1800',
      over: false,
      kjEntryCount: 0,
    });
  });

  test('Monday has seven days left and Sunday has one', () => {
    expect(budgetOf(week('14000', '0'), '2026-12-14').daysLeft).toBe(7);
    const sunday = budgetOf(week('14000', '13500'), '2026-12-20');
    expect(sunday).toMatchObject({ remaining: '500', daysLeft: 1, perDay: '500', over: false });
  });

  test('a day before the week counts the whole week and a day after it counts none', () => {
    expect(budgetOf(week('14000', '0'), '2026-12-10').daysLeft).toBe(7);
    const after = budgetOf(week('14000', '1000'), '2026-12-21');
    expect(after).toMatchObject({ remaining: '13000', daysLeft: 0, perDay: null, over: false });
  });

  test('an over-budget week has a negative remaining, over true and no per-day figure', () => {
    const over = budgetOf(week('14000', '15000'), '2026-12-16');
    expect(over).toMatchObject({ remaining: '-1000', over: true, perDay: null, daysLeft: 5 });
  });

  test('a week spent to exactly the budget is not over and has a per-day of 0', () => {
    expect(budgetOf(week('14000', '14000'), '2026-12-16')).toMatchObject({
      remaining: '0',
      over: false,
      perDay: '0',
    });
  });

  test('a week with no budget answers no_budget whatever was logged', () => {
    expect(remainingBudget(week(null, '5000'), day('2026-12-16'))).toEqual({ ok: true, value: { kind: 'no_budget' } });
  });

  test('a week with a budget and no kcal entry has the whole budget remaining', () => {
    expect(budgetOf(week('14000', null), '2026-12-14')).toMatchObject({ remaining: '14000', perDay: '2000' });
  });

  test('per-day rounds half away from zero on the exact remaining value', () => {
    // 10 over 4 days = 2.5 -> 3; 9 over 4 = 2.25 -> 2; 11 over 4 = 2.75 -> 3; 1 over 2 = 0.5 -> 1.
    expect(budgetOf(week('10', '0'), '2026-12-17').perDay).toBe('3');
    expect(budgetOf(week('9', '0'), '2026-12-17').perDay).toBe('2');
    expect(budgetOf(week('11', '0'), '2026-12-17').perDay).toBe('3');
    expect(budgetOf(week('1', '0'), '2026-12-19').perDay).toBe('1');
  });

  test('a fractional remaining is divided exactly, not through a float', () => {
    // 10.5 / 3 days (Fri, Sat, Sun) = 3.5 -> 4.
    expect(budgetOf(week('10.5', '0'), '2026-12-18')).toMatchObject({ remaining: '10.5', daysLeft: 3, perDay: '4' });
  });

  test('kJ entries are counted apart and never subtracted from the kcal budget', () => {
    const result = budgetOf(week('14000', '5000', { total: '20000', entryCount: 3 }), '2026-12-16');
    expect(result).toMatchObject({ remaining: '9000', kjEntryCount: 3, over: false });
  });

  test('a week start that is not a Monday is a typed invalid, not a guess', () => {
    for (const start of ['2026-12-15', '2026-12-20']) {
      expect(remainingBudget({ ...week('14000', '0'), weekStart: day(start) }, day('2026-12-16'))).toEqual({
        ok: false,
        error: { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
      });
    }
  });

  test('a week start that is not a civil date is a typed invalid', () => {
    expect(remainingBudget({ ...week('14000', '0'), weekStart: day('not-a-date') }, day('2026-12-16'))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
    });
  });

  test('a today that is not a civil date is a typed invalid', () => {
    expect(remainingBudget(week('14000', '0'), day('2026-13-45'))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'today', code: 'invalid' },
    });
  });

  test('weekStartOf gives the Monday of the week for every day of it', () => {
    for (const d of ['2026-12-14', '2026-12-16', '2026-12-20']) expect(weekStartOf(day(d))).toBe(MONDAY);
    expect(weekStartOf(day('2026-12-21'))).toBe('2026-12-21');
  });
});

describe('Task 212 foodBudget adapter', () => {
  const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
  const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
  const now = () => '2026-12-20T10:00:00.000Z' as Instant;

  beforeEach(() => door.callFunction.mockReset());
  afterEach(() => resetBackendForTests());

  test('a read sends p_week_start and maps the exact decimals, the unit and the counts', async () => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: {
        ok: true,
        value: {
          weekStart: MONDAY,
          budget: { energyKcal: '14000', effectiveFrom: MONDAY, revision: '2' },
          subtotals: [
            { energyUnit: 'kcal', total: '5000.5', entryCount: '4' },
            { energyUnit: 'kJ', total: '800', entryCount: 1 },
          ],
        },
      },
    });
    const result = await foodBudget.getWeekProgress(MONDAY);
    expect(door.callFunction).toHaveBeenCalledWith('food_week_progress', { p_week_start: MONDAY });
    expect(result).toEqual({
      ok: true,
      value: {
        weekStart: MONDAY,
        budget: { energyKcal: '14000', effectiveFrom: MONDAY, revision: 2 },
        subtotals: [
          { unit: 'kcal', total: '5000.5', entryCount: 4 },
          { unit: 'kJ', total: '800', entryCount: 1 },
        ],
      },
    });
  });

  test('a week with no budget reads as a null budget', async () => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: { ok: true, value: { weekStart: MONDAY, budget: null, subtotals: [] } },
    });
    expect(await foodBudget.getWeekProgress(MONDAY)).toEqual({
      ok: true,
      value: { weekStart: MONDAY, budget: null, subtotals: [] },
    });
  });

  test.each([
    ['offline', { kind: 'offline' }, { kind: 'offline' }],
    ['unconfirmed', { kind: 'unconfirmed' }, { kind: 'unconfirmed' }],
    ['unauthenticated', { kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    ['a database error', { kind: 'sql_error', sqlstate: '42501' }, { kind: 'unconfirmed' }],
    [
      'an invalid week start',
      { kind: 'answer', body: { ok: false, error: { kind: 'invalid', code: 'not_monday' } } },
      { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
    ],
    [
      'an invalid with no code',
      { kind: 'answer', body: { ok: false, error: { kind: 'invalid' } } },
      { kind: 'invalid', field: 'weekStart', code: 'invalid' },
    ],
    [
      'a denied answer',
      { kind: 'answer', body: { ok: false, error: { kind: 'denied' } } },
      { kind: 'unauthenticated' },
    ],
  ])('a read answering %s is a typed error', async (_name, outcome, expected) => {
    door.callFunction.mockResolvedValue(outcome);
    expect(await foodBudget.getWeekProgress(MONDAY)).toEqual({ ok: false, error: expected });
  });

  test('a save sends the week, the amount as a number and the operation id, and a retry resends the same id', async () => {
    const records = new Map<string, PendingCommand>();
    Object.assign(pendingCommands, {
      put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
      remove: async (id: OperationId) => (records.delete(id), { ok: true, value: null }),
      list: async () => ({ ok: true, value: [...records.values()] }),
    });
    const calls: { name: string; args: Record<string, unknown> }[] = [];
    const send: Send = async (name, args) => {
      calls.push({ name, args });
      return {
        kind: 'answer',
        body: { ok: true, value: { weekStart: MONDAY, energyKcal: '14000', effectiveFrom: MONDAY, revision: '3' } },
      } satisfies RpcOutcome;
    };
    const opts = { operationId: OP, accountId: ACCOUNT, send, now } as never;
    const input = { weekStart: MONDAY, energyKcal: D('14000') };
    const first = await foodBudget.setWeeklyBudget(input, opts);
    const retry = await foodBudget.setWeeklyBudget(input, opts);
    expect(first).toEqual({
      ok: true,
      value: { weekStart: MONDAY, energyKcal: '14000', effectiveFrom: MONDAY, revision: 3 },
    });
    expect(retry).toEqual(first);
    expect(calls.map((c) => c.name)).toEqual(['food_set_weekly_budget', 'food_set_weekly_budget']);
    expect(calls[0]?.args).toEqual({
      p_input: { weekStart: MONDAY, energyKcal: 14000 },
      p_operation_id: OP,
    });
    expect(calls[1]?.args).toEqual(calls[0]?.args);
  });
});
