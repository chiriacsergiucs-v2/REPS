// Task 157 (C-ST-43 to C-ST-45, BR-042, T-217, T-124): week helpers, the two input checks and the schedule adapter.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
  runCommand: door.runCommand,
}));

const model = await import('../../../packages/domain-strength/src/model/schedule.ts');
const { backendScheduleServer } = await import('../../../packages/domain-strength/src/data/schedule.ts');

const day = (v: string) => v as CivilDate;
const opts = { operationId: 'op-1' as OperationId, accountId: 'me' as AccountId };

beforeEach(() => {
  door.callFunction.mockReset();
  door.runCommand.mockReset();
});

describe('week helpers', () => {
  test('T-217 the week starts on Monday, across month and year ends', () => {
    expect(model.weekdayOfDate(day('2026-12-07'))).toBe(1);
    expect(model.weekdayOfDate(day('2026-12-13'))).toBe(7);
    expect(model.weekStartOfDate(day('2026-12-13'))).toBe('2026-12-07');
    expect(model.weekStartOfDate(day('2026-12-07'))).toBe('2026-12-07');
    expect(model.weekStartOfDate(day('2027-01-01'))).toBe('2026-12-28');
    expect(model.weekDates(day('2026-12-28'))).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  test('a weekday with no rule is null and an override sits on its own date', () => {
    const view = model.weekView({
      weekStart: day('2026-12-07'),
      days: [{ weekday: 2, dayType: 'hard', plannedRoutineId: null, revision: 1 }],
      overrides: [{ date: day('2026-12-09'), action: 'skip', detail: null, revision: 1 }],
    });
    expect(view).toHaveLength(7);
    expect(view[0]?.day).toBeNull();
    expect(view[1]?.day?.dayType).toBe('hard');
    expect(view.map((v) => v.overrides.length)).toEqual([0, 0, 1, 0, 0, 0, 0]);
  });
});

describe('validateScheduleDay', () => {
  test.each([
    [null, 'hard', 'weekday', 'required'],
    [0, 'hard', 'weekday', 'out_of_range'],
    [8, 'hard', 'weekday', 'out_of_range'],
    [1.5, 'hard', 'weekday', 'out_of_range'],
    [1, null, 'dayType', 'required'],
    [1, '', 'dayType', 'required'],
    [1, 'medium', 'dayType', 'invalid'],
  ])('weekday %s and type %s: %s %s', (weekday, dayType, field, code) => {
    expect(model.validateScheduleDay({ weekday, dayType })).toEqual({
      ok: false,
      error: { kind: 'invalid', field, code },
    });
  });

  test('the bounds 1 and 7 pass and a routine is kept only when given', () => {
    expect(model.validateScheduleDay({ weekday: 1, dayType: 'rest', plannedRoutineId: null })).toStrictEqual({
      ok: true,
      value: { weekday: 1, dayType: 'rest' },
    });
    expect(model.validateScheduleDay({ weekday: 7, dayType: 'easy', plannedRoutineId: 'r' })).toStrictEqual({
      ok: true,
      value: { weekday: 7, dayType: 'easy', plannedRoutineId: 'r' },
    });
  });
});

describe('validateScheduleOverride', () => {
  const rules = [{ weekday: 1 as const }];
  test.each([
    [null, 'skip', undefined, 'date', 'required'],
    ['2026-13-01', 'skip', undefined, 'date', 'invalid'],
    ['2026-12-07', null, undefined, 'action', 'required'],
    ['2026-12-07', 'delete', undefined, 'action', 'invalid'],
    ['2026-12-07', 'move', [], 'detail', 'invalid'],
    ['2026-12-08', 'skip', undefined, 'date', 'no_session'],
  ])('%s %s is refused', (date, action, detail, field, code) => {
    expect(model.validateScheduleOverride({ date, action, detail: detail as never }, rules)).toEqual({
      ok: false,
      error: { kind: 'invalid', field, code },
    });
  });

  test('a date whose weekday has a rule, rest or not, is accepted', () => {
    expect(model.validateScheduleOverride({ date: '2026-12-07', action: 'move', detail: { to: 1 } }, rules)).toEqual({
      ok: true,
      value: { date: '2026-12-07', action: 'move', detail: { to: 1 } },
    });
  });
});

describe('backendScheduleServer', () => {
  test('T-124 a retry passes the same operation id and input, so it is one operation', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    door.runCommand.mockResolvedValueOnce({ ok: true, value: { day: { weekday: 1, revision: 1 } } });
    const input = { day: { weekday: 1 as const, dayType: 'hard' as const }, baseRevision: 0 };
    expect(await backendScheduleServer.saveScheduleDay(input, opts)).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
    expect(await backendScheduleServer.saveScheduleDay(input, opts)).toEqual({
      ok: true,
      value: { weekday: 1, revision: 1 },
    });
    expect(door.runCommand.mock.calls[0]).toEqual([
      'strength_save_schedule_day',
      { p_base_revision: 0, p_day: input.day },
      { ...opts, overwrites: JSON.stringify(['schedule_day', 1]) },
    ]);
    expect(door.runCommand.mock.calls[1]).toEqual(door.runCommand.mock.calls[0]);
  });

  test('the override commands send the override and removal sends only date and action', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: { override: { action: 'skip' } } });
    const override = { date: day('2026-12-07'), action: 'skip' as const, detail: { a: 1 } };
    await backendScheduleServer.setScheduleOverride({ override, baseRevision: 2 }, opts);
    await backendScheduleServer.removeScheduleOverride({ override, baseRevision: 3 }, opts);
    expect(door.runCommand.mock.calls.map((c) => [c[0], c[1]])).toEqual([
      ['strength_set_schedule_override', { p_base_revision: 2, p_override: override }],
      ['strength_remove_schedule_override', { p_base_revision: 3, p_override: { date: '2026-12-07', action: 'skip' } }],
    ]);
  });

  test('a week with no rows is two empty lists', async () => {
    const value = { weekStart: '2026-12-07', days: [], overrides: [] };
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: true, value } });
    expect(await backendScheduleServer.readWeekSchedule(day('2026-12-07'))).toEqual({ ok: true, value });
    expect(door.callFunction).toHaveBeenCalledWith('strength_get_week_schedule', { p_week_start: '2026-12-07' });
  });

  test.each([
    [
      { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
      { kind: 'invalid', field: 'weekStart', code: 'not_monday' },
    ],
    [{ kind: 'unauthenticated' }, { kind: 'unauthenticated' }],
    [{ kind: 'other' }, { kind: 'unconfirmed' }],
  ])('a refused week read %j answers %j', async (error, expected) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error } });
    expect(await backendScheduleServer.readWeekSchedule(day('2026-12-08'))).toEqual({ ok: false, error: expected });
  });
});
