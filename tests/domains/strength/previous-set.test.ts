// Row 121 (Task 201): the label rule of the previous set and its read.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { previousSetLabel, type PreviousSet } from '@reps/domain-strength/model';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));
const { readPreviousSet } = await import('@reps/domain-strength/data');

const previous = (fromOtherRoutine: boolean) =>
  ({ sessionDate: '2026-12-01', loadValue: '30', loadUnit: 'kg', reps: 8, fromOtherRoutine }) as PreviousSet;

describe('previousSetLabel', () => {
  test('no previous set shows nothing, whether or not a routine was asked for', () => {
    expect(previousSetLabel(null, null)).toBeNull();
    expect(previousSetLabel(null, 'Spate')).toBeNull();
  });
  test('the other-routine fallback is marked even when a routine was asked for', () => {
    expect(previousSetLabel(previous(true), 'Spate')).toBe('other_routine');
  });
  test('the set of the asked routine is named; with no routine asked it is unnamed', () => {
    expect(previousSetLabel(previous(false), 'Spate')).toBe('routine');
    expect(previousSetLabel(previous(false), null)).toBe('unnamed');
  });
});

describe('readPreviousSet', () => {
  const EXERCISE = '11111111-1111-4111-8111-111111111111' as Uuid;
  const ROUTINE = '22222222-2222-4222-8222-222222222222' as Uuid;
  beforeEach(() => door.callFunction.mockReset());
  const answer = (value: unknown) => door.callFunction.mockResolvedValue({ kind: 'answer', body: value });

  test('passes the exercise and the routine id, null when none is asked', async () => {
    answer(null);
    await readPreviousSet(EXERCISE, ROUTINE);
    await readPreviousSet(EXERCISE, null);
    expect(door.callFunction.mock.calls.map((c) => c.slice(0, 2))).toEqual([
      ['strength_previous_set', { p_exercise_id: EXERCISE, p_routine_id: ROUTINE }],
      ['strength_previous_set', { p_exercise_id: EXERCISE, p_routine_id: null }],
    ]);
  });

  test('a null answer stays null, never a zero set', async () => {
    answer(null);
    expect(await readPreviousSet(EXERCISE, null)).toEqual({ ok: true, value: null });
  });

  test('the load is returned in canonical decimal form', async () => {
    answer({ ...previous(false), loadValue: '30.500' });
    const found = await readPreviousSet(EXERCISE, null);
    expect(found.ok && found.value?.loadValue).toBe('30.5');
  });

  test('a failed read is an error, not an empty answer', async () => {
    door.callFunction.mockResolvedValue({ kind: 'offline' });
    expect((await readPreviousSet(EXERCISE, null)).ok).toBe(false);
  });
});
