// Tasks 179, 182, 183 (F-114): the step editor's check and command form, the kitchen timer's text, and the typed refusals
// of food_prep_session, with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clockText, MAX_STEP_TEXT, MAX_STEPS, secondsLeft, stepProblem, stepsInput } from '@reps/domain-food/model';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const { foodPrep } = await import('@reps/domain-food');

beforeEach(() => door.callFunction.mockReset());

describe('foodPrep refusals', () => {
  test.each([
    [{ kind: 'unauthenticated' }, 'unauthenticated'],
    [{ kind: 'not_found' }, 'not_found'],
    [{ kind: 'something_new' }, 'unconfirmed'],
  ])('food_prep_session refusing %j is %s', async (error, kind) => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error } });
    expect(await foodPrep.readSession({ planId: 'plan' as Uuid })).toEqual({ ok: false, error: { kind } });
  });
});

describe('step editor check', () => {
  const row = (id: number, text: string, minutes = '') => ({ id, text, minutes });

  test('the limits are 100 steps of 2000 characters', () => {
    expect([MAX_STEPS, MAX_STEP_TEXT]).toEqual([100, 2000]);
  });

  test('the first refused row and field is named', () => {
    expect(stepProblem([row(1, 'Taie.'), row(2, '  ')])).toEqual({ row: 2, field: 'text', code: 'textRequired' });
    expect(stepProblem([row(1, 'x'.repeat(MAX_STEP_TEXT + 1))])?.code).toBe('textTooLong');
    for (const minutes of ['1,5', '-1', 'abc', '100000']) {
      expect(stepProblem([row(3, 'Fierbe.', minutes)])).toEqual({ row: 3, field: 'minutes', code: 'minutesWhole' });
    }
  });

  test('a full-length text counted by code points, spaces around it and empty or whole minutes pass', () => {
    expect(stepProblem([row(1, ` ${'ș'.repeat(MAX_STEP_TEXT)} `, ' 15 '), row(2, '😀'.repeat(MAX_STEP_TEXT))])).toBe(
      null,
    );
  });

  test('the command form trims and reads empty minutes as null', () => {
    expect(stepsInput([row(1, ' Taie. ', ' '), row(2, 'Fierbe.', ' 0 ')])).toEqual([
      { text: 'Taie.', minutes: null },
      { text: 'Fierbe.', minutes: 0 },
    ]);
  });

  test('the timer counts whole seconds up, never below zero, and writes m:ss', () => {
    expect(secondsLeft(10_000, 8_999)).toBe(2);
    expect(secondsLeft(10_000, 10_000)).toBe(0);
    expect(secondsLeft(10_000, 20_000)).toBe(0);
    expect(clockText(245)).toBe('4:05');
    expect(clockText(0)).toBe('0:00');
  });
});
