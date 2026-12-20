// Tasks 236, 239 and 242 (PF-116 superset, warm-up flag, perceived effort): the optional per-set fields of the workout
// draft. A key is absent when unset, so an older draft restores unchanged (T-080); a present but malformed value makes the
// record unreadable, never repaired; grouping, flagging and rating keep values, units and positions (T-066, T-074);
// finishPayload sends each field only for the sets that carry it (C-ST-08). Effort vectors are the server's (T-035).
import { describe, expect, test } from 'vitest';
import {
  addSet,
  assignGroup,
  clearGroup,
  finishPayload,
  newDraft,
  parseDraft,
  selectResumeSet,
  setEffort,
  setWarmup,
  supersetGroups,
  validateEffort,
  volumeLoad,
  type WorkoutDraft,
} from '@reps/domain-strength/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const SESSION = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;
const ROW = 'bbbbbbbb-0000-4000-8000-000000000011' as Uuid;
const SQUAT = 'bbbbbbbb-0000-4000-8000-000000000012' as Uuid;
const GROUP = 'ab000000-0000-4000-8000-000000000001' as Uuid;
const ZONE = 'Europe/Bucharest' as IanaZone;
const setId = (n: number) => `cccccccc-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;

/** Four sets: row, squat, row, squat; ids 1..4. */
function draft(): WorkoutDraft {
  let d = newDraft({ accountId: ACCOUNT, sessionId: SESSION, now: '2026-12-08T08:00:00.000Z' as Instant, zone: ZONE });
  [ROW, SQUAT, ROW, SQUAT].forEach((exerciseId, i) => {
    d = addSet(d, {
      id: setId(i + 1),
      exerciseId,
      exerciseName: exerciseId === ROW ? 'Ramat cu bara' : 'Genuflexiuni',
      loadValue: String(40 + i * 10) as Decimal,
      loadUnit: i === 3 ? 'lb' : 'kg',
      reps: 5 + i,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  return d;
}

/** The stored form: what the device store would hand back to `parseDraft`. */
const stored = (d: WorkoutDraft): Record<string, unknown> => JSON.parse(JSON.stringify(d)) as Record<string, unknown>;
const withSetField = (d: WorkoutDraft, index: number, field: string, value: unknown): Record<string, unknown> => {
  const raw = stored(d);
  (raw.sets as Record<string, unknown>[])[index] = {
    ...(raw.sets as Record<string, unknown>[])[index],
    [field]: value,
  };
  return raw;
};
/** What a set holds besides the optional fields: its values, unit and position. */
const core = (d: WorkoutDraft) =>
  d.sets.map(({ id, exerciseId, position, loadValue, loadUnit, reps }) => ({
    id,
    exerciseId,
    position,
    loadValue,
    loadUnit,
    reps,
  }));

describe('Task 236 superset groups in the draft', () => {
  test('T-075 a draft saved with a group reopens with it', () => {
    const grouped = assignGroup(draft(), [setId(1), setId(2)], GROUP);
    const reopened = parseDraft(stored(grouped));
    expect(reopened).toEqual(grouped);
    expect(reopened?.sets.map((s) => s.groupId)).toEqual([GROUP, GROUP, undefined, undefined]);
  });

  test('T-080 a draft without the field restores unchanged and has no groupId key', () => {
    const plain = draft();
    const reopened = parseDraft(stored(plain));
    expect(reopened).toEqual(plain);
    expect(reopened?.sets.every((s) => !('groupId' in s))).toBe(true);
  });

  test.each([
    ['a number', 7],
    ['text that is not an id', 'not-a-uuid'],
    ['null', null],
    ['an empty string', ''],
  ])('T-080 a malformed groupId (%s) is unreadable, never repaired', (_name, value) => {
    expect(parseDraft(withSetField(draft(), 1, 'groupId', value))).toBeNull();
  });

  test('grouping keeps values, units and positions and touches no other set', () => {
    const before = draft();
    const after = assignGroup(before, [setId(2), setId(4)], GROUP);
    expect(core(after)).toEqual(core(before));
    expect(after.sets.map((s) => s.groupId)).toEqual([undefined, GROUP, undefined, GROUP]);
    expect(before.sets.every((s) => s.groupId === undefined)).toBe(true);
  });

  test('a set id that is not in the draft is ignored', () => {
    const before = draft();
    expect(assignGroup(before, [setId(99)], GROUP)).toEqual(before);
  });

  test('clearGroup removes the key so the record reads as an older draft does', () => {
    const grouped = assignGroup(draft(), [setId(1), setId(2)], GROUP);
    const cleared = clearGroup(grouped, [setId(1)]);
    expect('groupId' in (cleared.sets[0] ?? {})).toBe(false);
    expect(cleared.sets[1]?.groupId).toBe(GROUP);
    expect(clearGroup(grouped, [setId(1), setId(2)])).toEqual(draft());
  });

  test('supersetGroups lists the groups in order of their first set with the exercises of each', () => {
    const other = 'ab000000-0000-4000-8000-000000000002' as Uuid;
    let d = assignGroup(draft(), [setId(3), setId(4)], other);
    d = assignGroup(d, [setId(1), setId(2)], GROUP);
    const groups = supersetGroups(d);
    expect(groups.map((g) => g.groupId)).toEqual([GROUP, other]);
    expect(groups[0]?.sets.map((s) => s.id)).toEqual([setId(1), setId(2)]);
    expect(groups[0]?.exerciseIds).toEqual([ROW, SQUAT]);
    expect(supersetGroups(draft())).toEqual([]);
  });

  test('T-066 T-074 selectResumeSet ignores the group: the prefill is the exercise own last set', () => {
    const plain = selectResumeSet(SQUAT, draft(), null);
    const grouped = selectResumeSet(SQUAT, assignGroup(draft(), [setId(1), setId(2), setId(4)], GROUP), null);
    expect(grouped).toEqual(plain);
    expect(grouped).toEqual({ loadValue: '70', loadUnit: 'lb', reps: 8, from: { kind: 'this_session' } });
  });

  test('finishPayload sends groupId only for grouped sets', () => {
    const payload = finishPayload(assignGroup(draft(), [setId(1), setId(2)], GROUP)) as {
      sets: Record<string, unknown>[];
    };
    expect(payload.sets.map((s) => 'groupId' in s)).toEqual([true, true, false, false]);
    expect(payload.sets[0]?.groupId).toBe(GROUP);
    const plain = finishPayload(draft()) as { sets: Record<string, unknown>[] };
    expect(plain.sets.some((s) => 'groupId' in s)).toBe(false);
  });
});

describe('Task 239 warm-up flag', () => {
  const sets = [
    { loadValue: '20' as Decimal, reps: 10, isWarmup: true },
    { loadValue: '60' as Decimal, reps: 5 },
    { loadValue: '60' as Decimal, reps: 5, isWarmup: false },
  ];

  test('volume excludes warm-ups by default and the two figures differ only by the flagged sets', () => {
    expect(volumeLoad(sets)).toBe('600');
    expect(volumeLoad(sets, { includeWarmups: true })).toBe('800');
    expect(volumeLoad(sets, { includeWarmups: false })).toBe('600');
    expect(
      volumeLoad(
        sets.filter((s) => s.isWarmup !== true),
        { includeWarmups: true },
      ),
    ).toBe(volumeLoad(sets));
  });

  test('volume of no sets and of only warm-ups is 0', () => {
    expect(volumeLoad([])).toBe('0');
    expect(volumeLoad(sets.slice(0, 1))).toBe('0');
  });

  test('setWarmup flags one set, keeps values and positions, and unflagging removes the key', () => {
    const before = draft();
    const flagged = setWarmup(before, setId(1), true);
    expect(flagged.sets.map((s) => s.isWarmup)).toEqual([true, undefined, undefined, undefined]);
    expect(core(flagged)).toEqual(core(before));
    const unflagged = setWarmup(flagged, setId(1), false);
    expect('isWarmup' in (unflagged.sets[0] ?? {})).toBe(false);
    expect(unflagged).toEqual(before);
  });

  test('T-080 T-082 a draft with isWarmup reopens with it and an older draft restores', () => {
    const flagged = setWarmup(draft(), setId(2), true);
    expect(parseDraft(stored(flagged))).toEqual(flagged);
    expect(parseDraft(stored(draft()))).toEqual(draft());
  });

  test.each([
    ['a string', 'true'],
    ['a number', 1],
    ['null', null],
  ])('T-080 a non-boolean isWarmup (%s) is unreadable', (_name, value) => {
    expect(parseDraft(withSetField(draft(), 0, 'isWarmup', value))).toBeNull();
  });

  test('finishPayload sends isWarmup true only for flagged sets', () => {
    const payload = finishPayload(setWarmup(draft(), setId(1), true)) as { sets: Record<string, unknown>[] };
    expect(payload.sets.map((s) => s.isWarmup)).toEqual([true, undefined, undefined, undefined]);
    expect(payload.sets.map((s) => 'isWarmup' in s)).toEqual([true, false, false, false]);
  });
});

describe('Task 242 perceived effort', () => {
  test.each([
    ['', null],
    ['   ', null],
    ['1', 1],
    ['5', 5],
    ['10', 10],
    [' 7 ', 7],
  ])('T-035 validateEffort(%j) accepts and gives %j', (text, expected) => {
    expect(validateEffort(text)).toEqual({ ok: true, value: expected });
  });

  test.each([
    ['0', 'out_of_range'],
    ['11', 'out_of_range'],
    ['-3', 'out_of_range'],
    ['100', 'out_of_range'],
    ['7,5', 'not_integer'],
    ['7.5', 'not_integer'],
    ['abc', 'not_a_number'],
    ['7a', 'not_a_number'],
  ])('T-035 validateEffort(%j) is the typed problem %s, never clamped or rounded', (text, code) => {
    expect(validateEffort(text)).toEqual({ ok: false, error: { kind: 'invalid', field: 'effort', code } });
  });

  test('setEffort rates one set, keeps values and positions, and clearing removes the key', () => {
    const before = draft();
    const rated = setEffort(before, setId(3), 8);
    expect(rated.sets.map((s) => s.effort)).toEqual([undefined, undefined, 8, undefined]);
    expect(core(rated)).toEqual(core(before));
    const cleared = setEffort(rated, setId(3), null);
    expect('effort' in (cleared.sets[2] ?? {})).toBe(false);
    expect(cleared).toEqual(before);
  });

  test('T-080 a draft saved without effort restores unchanged and one with a rating reopens with it', () => {
    expect(parseDraft(stored(draft()))).toEqual(draft());
    const rated = setEffort(draft(), setId(1), 10);
    expect(parseDraft(stored(rated))).toEqual(rated);
  });

  test.each([
    ['zero', 0],
    ['eleven', 11],
    ['a fraction', 7.5],
    ['text', '7'],
    ['null', null],
    ['not finite', Number.POSITIVE_INFINITY],
  ])('T-080 a malformed effort (%s) is unreadable, never repaired', (_name, value) => {
    expect(parseDraft(withSetField(draft(), 0, 'effort', value))).toBeNull();
  });

  test('finishPayload sends effort only for rated sets', () => {
    const payload = finishPayload(setEffort(setEffort(draft(), setId(1), 6), setId(4), 10)) as {
      sets: Record<string, unknown>[];
    };
    expect(payload.sets.map((s) => s.effort)).toEqual([6, undefined, undefined, 10]);
    expect(payload.sets.map((s) => 'effort' in s)).toEqual([true, false, false, true]);
  });

  test('group, warm-up and effort together survive the stored form and the payload carries all three', () => {
    let d = assignGroup(draft(), [setId(1)], GROUP);
    d = setWarmup(d, setId(1), true);
    d = setEffort(d, setId(1), 4);
    expect(parseDraft(stored(d))).toEqual(d);
    const payload = finishPayload(d) as { sets: Record<string, unknown>[] };
    expect(payload.sets[0]).toMatchObject({ groupId: GROUP, isWarmup: true, effort: 4 });
  });
});
