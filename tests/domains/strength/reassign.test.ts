// Task 245 (C-ST-34, F-054): previewReassign over the sets the client already read, and the reassignSets adapter over a
// fake `send`. The preview counts chosen sets already on the target apart and does not move them, lists each session once
// newest first and ignores a soft-deleted one; the command sends p_set_ids and p_exercise_id with the caller's operation id
// and a retry reuses it (ADR-010); typed errors for setIds and exerciseId come back as values (QG-15).
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { resetBackendForTests, type RpcOutcome, type Send } from '@reps/backend';
import { pendingCommands, type PendingCommand } from '@reps/device';
import { backendServer } from '../../../packages/domain-strength/src/data/server.ts';
import { previewReassign, type PerformedSet, type WorkoutSession } from '@reps/domain-strength/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

const ACCOUNT = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const OP = '0a000000-0000-4000-8000-000000000001' as OperationId;
const ROW = 'bbbbbbbb-0000-4000-8000-000000000011' as Uuid;
const SQUAT = 'bbbbbbbb-0000-4000-8000-000000000012' as Uuid;
const TARGET = 'bbbbbbbb-0000-4000-8000-000000000013' as Uuid;
const now = () => '2026-12-20T10:00:00.000Z' as Instant;
const id = (prefix: string, n: number) => `${prefix}000000-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;

const set = (n: number, exerciseId: Uuid, position: number): PerformedSet => ({
  id: id('cc', n),
  exerciseId,
  position,
  loadValue: '50' as Decimal,
  loadUnit: 'kg',
  reps: 5,
  exerciseName: 'Exercitiu',
  excludedFromComparison: false,
});
const session = (n: number, date: string, sets: PerformedSet[], deletedAt: Instant | null = null): WorkoutSession => ({
  id: id('dd', n),
  clientId: ACCOUNT,
  sessionDate: date as CivilDate,
  source: 'logged',
  confirmedAt: '2026-12-01T10:00:00.000Z' as Instant,
  revision: 1,
  deletedAt,
  sets,
});
const ids = (...ns: number[]) => new Set(ns.map((n) => id('cc', n)));

describe('Task 245 previewReassign', () => {
  const sessions = [
    session(1, '2026-12-01', [set(1, ROW, 1), set(2, SQUAT, 2)]),
    session(2, '2026-12-10', [set(3, ROW, 1), set(4, ROW, 2)]),
    session(3, '2026-12-05', [set(5, SQUAT, 1)]),
  ];

  test('the chosen sets are listed newest session first, then by position, and the others are left out', () => {
    const preview = previewReassign({ sessions, setIds: ids(1, 3, 4, 5), targetExerciseId: TARGET });
    expect(preview.moving.map((r) => r.set.id)).toEqual([id('cc', 3), id('cc', 4), id('cc', 5), id('cc', 1)]);
    expect(preview.alreadyOnTarget).toBe(0);
  });

  test('chosen sets already on the target are counted apart and not moved', () => {
    const preview = previewReassign({ sessions, setIds: ids(1, 2, 5), targetExerciseId: SQUAT });
    expect(preview.moving.map((r) => r.set.id)).toEqual([id('cc', 1)]);
    expect(preview.alreadyOnTarget).toBe(2);
    // A session whose chosen sets are all on the target is not one whose revision rises.
    expect(preview.sessions).toEqual([{ id: id('dd', 1), sessionDate: '2026-12-01' }]);
  });

  test('each session is listed once, newest first, with at least one moving set', () => {
    const preview = previewReassign({ sessions, setIds: ids(1, 2, 3, 4, 5), targetExerciseId: TARGET });
    expect(preview.sessions).toEqual([
      { id: id('dd', 2), sessionDate: '2026-12-10' },
      { id: id('dd', 3), sessionDate: '2026-12-05' },
      { id: id('dd', 1), sessionDate: '2026-12-01' },
    ]);
  });

  test('a soft-deleted session is ignored: its sets are neither moved nor counted', () => {
    const withDeleted = [
      ...sessions,
      session(4, '2026-12-15', [set(6, ROW, 1)], '2026-12-16T08:00:00.000Z' as Instant),
    ];
    const preview = previewReassign({ sessions: withDeleted, setIds: ids(6, 3), targetExerciseId: TARGET });
    expect(preview.moving.map((r) => r.set.id)).toEqual([id('cc', 3)]);
    expect(preview.sessions.map((s) => s.id)).toEqual([id('dd', 2)]);
    expect(previewReassign({ sessions: withDeleted, setIds: ids(6), targetExerciseId: ROW }).alreadyOnTarget).toBe(0);
  });

  test('no chosen set, or an id that is in no session, gives an empty preview', () => {
    const empty = { moving: [], alreadyOnTarget: 0, sessions: [] };
    expect(previewReassign({ sessions, setIds: new Set(), targetExerciseId: TARGET })).toEqual(empty);
    expect(previewReassign({ sessions, setIds: ids(99), targetExerciseId: TARGET })).toEqual(empty);
    expect(previewReassign({ sessions: [], setIds: ids(1), targetExerciseId: TARGET })).toEqual(empty);
  });

  test('the sets themselves are returned unchanged, with their session', () => {
    const preview = previewReassign({ sessions, setIds: ids(3), targetExerciseId: TARGET });
    expect(preview.moving).toEqual([{ session: sessions[1], set: sessions[1]?.sets[0] }]);
  });
});

describe('Task 245 reassignSets adapter', () => {
  type Call = { name: string; args: Record<string, unknown> };
  function fakeSend(answer: () => RpcOutcome) {
    const calls: Call[] = [];
    const send: Send = async (name, args) => {
      calls.push({ name, args });
      return answer();
    };
    return { calls, send };
  }
  const opts = (send: Send) => ({ operationId: OP, accountId: ACCOUNT, send, now }) as never;
  const answerOf = {
    changedSetCount: 2,
    sessionsWithNotes: [{ sessionId: id('dd', 2), sessionDate: '2026-12-10', revision: 2, noteCount: 1 }],
  };
  const input = { setIds: [id('cc', 1), id('cc', 2)], exerciseId: TARGET };

  beforeEach(() => {
    const records = new Map<string, PendingCommand>();
    Object.assign(pendingCommands, {
      put: async (c: PendingCommand) => (records.set(c.operationId, c), { ok: true, value: c }),
      remove: async (opId: OperationId) => (records.delete(opId), { ok: true, value: null }),
      list: async () => ({ ok: true, value: [...records.values()] }),
    });
  });
  afterEach(() => resetBackendForTests());

  test('the payload names p_set_ids and p_exercise_id and the operation id, and a retry reuses the id', async () => {
    const server = fakeSend(() => ({ kind: 'answer', body: { ok: true, value: answerOf } }));
    const first = await backendServer.reassignSets(input, opts(server.send));
    const retry = await backendServer.reassignSets(input, opts(server.send));
    expect(first).toEqual({ ok: true, value: answerOf });
    expect(retry).toEqual(first);
    expect(server.calls.map((c) => c.name)).toEqual(['strength_reassign_sets', 'strength_reassign_sets']);
    expect(server.calls[0]?.args).toEqual({
      p_set_ids: input.setIds,
      p_exercise_id: TARGET,
      p_operation_id: OP,
    });
    expect(server.calls[1]?.args).toEqual(server.calls[0]?.args);
  });

  test.each([
    ['setIds', { kind: 'invalid', field: 'setIds', code: 'required' }],
    ['exerciseId', { kind: 'invalid', field: 'exerciseId', code: 'not_found' }],
    ['a missing set', { kind: 'not_found' }],
  ])('the typed error for %s comes back as a value', async (_name, error) => {
    const server = fakeSend(() => ({ kind: 'answer', body: { ok: false, error } }));
    expect(await backendServer.reassignSets(input, opts(server.send))).toEqual({ ok: false, error });
  });

  test('an answer that never arrived is unconfirmed, never ok', async () => {
    const server = fakeSend(() => ({ kind: 'unconfirmed' }));
    expect(await backendServer.reassignSets(input, opts(server.send))).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
  });
});
