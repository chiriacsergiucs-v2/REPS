// The strength server adapter (C-ST-02..C-ST-47): how rows and function answers become the app's values, and what each
// read and write asks for. The backend door and the command runner are fakes. Reassign is in reassign.test.ts.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, CivilMonth } from '@reps/shared/time';

const door = vi.hoisted(() => ({ runCommand: vi.fn(), query: vi.fn(), queryAll: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  ...door,
}));

const { backendServer, backendEquipmentTags, toSession } =
  await import('../../../packages/domain-strength/src/data/server.ts');

const ME = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const ID = 'bbbbbbbb-0000-4000-8000-000000000002' as Uuid;
const opts = { operationId: '0a000000-0000-4000-8000-000000000001' as OperationId, accountId: ME };
const ok = <T>(value: T) => ({ ok: true as const, value });
const fail = <E>(error: E) => ({ ok: false as const, error });
const answer = (body: unknown) => ({ kind: 'answer' as const, body });
const sent = () => door.runCommand.mock.calls.at(-1) as [string, Record<string, unknown>, Record<string, unknown>];
const session = (sets: unknown[] = []) => ({ id: ID, sessionDate: '2026-12-08', revision: 1, sets });
const rawSet = { id: 's1', loadValue: '50.00', reps: 5, groupId: null, isWarmup: false, effort: null };

beforeEach(() => vi.resetAllMocks());

describe('session rows', () => {
  test('a plain set leaves out the null group, the false warm-up flag and the null effort', () => {
    const [set] = toSession(session([rawSet]) as never).sets;
    expect(set).toEqual({ id: 's1', loadValue: '50', reps: 5 });
  });

  test('a grouped warm-up set with a rating keeps all three, a rating of 0 included', () => {
    const [set] = toSession(session([{ ...rawSet, groupId: ID, isWarmup: true, effort: 0 }]) as never).sets;
    expect(set).toMatchObject({ groupId: ID, isWarmup: true, effort: 0 });
  });
});

describe('reads', () => {
  test('a refused bounded read is an error, never an empty list', async () => {
    door.callFunction.mockResolvedValueOnce(answer({ ok: false }));
    expect(await backendServer.listSessions(null, null, -1)).toEqual(fail({ kind: 'unconfirmed' }));
  });

  test('the limit is sent only when given, and each session is converted', async () => {
    door.callFunction.mockResolvedValue(answer([session([rawSet])]));
    const all = await backendServer.listSessions(null, null);
    expect(door.callFunction).toHaveBeenLastCalledWith('strength_list_sessions', { p_from: null, p_to: null });
    expect(all.ok && all.value[0]?.sets[0]?.loadValue).toBe('50');
    await backendServer.listSessions('2026-12-01' as CivilDate, null, 3);
    expect(door.callFunction).toHaveBeenLastCalledWith('strength_list_sessions', {
      p_from: '2026-12-01',
      p_to: null,
      p_limit: 3,
    });
    await backendServer.listExerciseSessions(ID);
    expect(door.callFunction).toHaveBeenLastCalledWith('strength_list_exercise_sessions', {
      p_exercise_id: ID,
      p_limit: null,
    });
  });

  test('a session that is not there is not_found; a sign-out stays a sign-out', async () => {
    door.callFunction.mockResolvedValueOnce(answer(null));
    expect(await backendServer.getSession(ID)).toEqual(fail({ kind: 'not_found' }));
    door.callFunction.mockResolvedValueOnce({ kind: 'unauthenticated' });
    expect(await backendServer.getSession(ID)).toEqual(fail({ kind: 'unauthenticated' }));
  });

  test('the resume set is converted, and no earlier set is null', async () => {
    door.callFunction.mockResolvedValueOnce(answer({ loadValue: '62.50', reps: 8 }));
    expect(await backendServer.resumeSet(ID)).toEqual(ok({ loadValue: '62.5', reps: 8 }));
    door.callFunction.mockResolvedValueOnce(answer(null));
    expect(await backendServer.resumeSet(ID)).toEqual(ok(null));
  });

  test('the whole exercise list is read in pages; a failure is typed', async () => {
    door.queryAll.mockResolvedValueOnce(ok([{ id: ID }]));
    expect(await backendServer.listExercises()).toEqual(ok([{ id: ID }]));
    expect(door.queryAll).toHaveBeenCalledWith('strength_my_exercises', expect.any(String), 'id');
    door.queryAll.mockResolvedValueOnce(fail({ kind: 'truncated' }));
    expect(await backendServer.listExercises()).toEqual(fail({ kind: 'truncated' }));
  });

  test('a calendar month is read from its first to its last day', async () => {
    door.query.mockResolvedValue(ok([]));
    await backendServer.calendarDays('2028-02' as CivilMonth);
    expect(door.query).toHaveBeenLastCalledWith(
      'strength_calendar_days',
      expect.any(String),
      {},
      { column: 'session_date', from: '2028-02-01', to: '2028-02-29' },
    );
  });

  test('equipment is null when nothing is saved, and its masses are canonical otherwise', async () => {
    door.query.mockResolvedValueOnce(ok([]));
    expect(await backendServer.equipment()).toEqual(ok(null));
    door.query.mockResolvedValueOnce(
      ok([{ unit: 'kg', barMass: '20.00', collarMass: null, platePairs: [{ mass: '1.250', pairs: 2 }], revision: 1 }]),
    );
    expect(await backendServer.equipment()).toMatchObject({
      ok: true,
      value: { barMass: '20', collarMass: null, platePairs: [{ mass: '1.25', pairs: 2 }] },
    });
    door.query.mockResolvedValueOnce(fail({ kind: 'offline' }));
    expect(await backendServer.equipment()).toEqual(fail({ kind: 'offline' }));
  });
});

describe('writes', () => {
  test('a revise sends the date and sets and overwrites that session', async () => {
    door.runCommand.mockResolvedValueOnce(ok(session([rawSet])));
    const done = await backendServer.reviseSession(
      { sessionId: ID, baseRevision: 2, sessionDate: '2026-12-08' as CivilDate, sets: [] },
      opts,
    );
    expect(sent()).toEqual([
      'strength_revise_session',
      { p_session_id: ID, p_base_revision: 2, p_session: { sessionDate: '2026-12-08', sets: [] } },
      { ...opts, overwrites: JSON.stringify(['session', ID]) },
    ]);
    expect(done.ok && done.value.sets[0]?.loadValue).toBe('50');
  });

  test('a delete without consent answers the bare record; with the sets it is converted', async () => {
    const bare = { id: ID, deletedAt: 'd', revision: 3 };
    door.runCommand.mockResolvedValueOnce(ok(bare));
    const input = { sessionId: ID, baseRevision: 2, deleted: true };
    expect(await backendServer.setSessionDeleted(input, opts)).toEqual(ok(bare));
    door.runCommand.mockResolvedValueOnce(ok(session([rawSet])));
    const whole = await backendServer.setSessionDeleted({ ...input, deleted: false }, opts);
    expect(whole).toMatchObject({ ok: true, value: { sets: [{ loadValue: '50' }] } });
  });

  test('saving equipment converts the stored answer and overwrites the one equipment record', async () => {
    door.runCommand.mockResolvedValueOnce(ok({ barMass: '15.0', collarMass: '2.50', platePairs: [] }));
    const saved = await backendServer.saveEquipment({ baseRevision: 0, equipment: {} as never }, opts);
    expect(saved).toMatchObject({ ok: true, value: { barMass: '15', collarMass: '2.5' } });
    expect(sent()[2]).toMatchObject({ overwrites: JSON.stringify(['equipment']) });
  });

  test.each([
    [
      'strength_set_rest_timer',
      ['rest_timer', ID],
      () => backendServer.setRestTimer({ exerciseId: ID, baseRevision: 0, enabled: true, durationSeconds: 90 }, opts),
    ],
    [
      'strength_save_reminder',
      ['reminder', ID],
      () => backendServer.saveReminder({ exerciseId: ID, baseRevision: 0, body: 'x' }, opts),
    ],
  ] as const)('%s overwrites the setting of that exercise only', async (name, target, call) => {
    await call();
    expect(sent()[0]).toBe(name);
    expect(sent()[2]).toMatchObject({ overwrites: JSON.stringify(target) });
  });

  test('place and exercise tags are sent with the base revision', async () => {
    await backendEquipmentTags.setLocationEquipment({ locationId: ID, baseRevision: 4, tags: ['bara'] }, opts);
    expect(sent()).toEqual([
      'strength_set_location_equipment',
      { p_location_id: ID, p_base_revision: 4, p_tags: ['bara'] },
      opts,
    ]);
    await backendEquipmentTags.setExerciseEquipment({ exerciseId: ID, baseRevision: 1, tags: [] }, opts);
    expect(sent()[1]).toEqual({ p_exercise_id: ID, p_base_revision: 1, p_tags: [] });
  });
});

describe('listRecentRecords (C-ST-53)', () => {
  const row = {
    exerciseId: ID,
    sessionId: 's',
    sessionDate: '2026-12-08',
    setId: 'x',
    loadValue: '50.00',
    loadUnit: 'kg',
  };

  test('asks for the count and maps each row, the load in its canonical form', async () => {
    door.callFunction.mockResolvedValue(answer([row]));
    const done = await backendServer.listRecentRecords(3);
    expect(door.callFunction).toHaveBeenLastCalledWith('strength_recent_records', { p_count: 3 });
    const { exerciseId, ...best } = row;
    expect(done).toEqual(ok([{ id: exerciseId, best: { ...best, loadValue: '50' } }]));
  });

  test('a refused read is an error, never an empty list', async () => {
    door.callFunction.mockResolvedValue(answer({ ok: false }));
    expect((await backendServer.listRecentRecords(-1)).ok).toBe(false);
  });
});

describe('a stale revise', () => {
  test('the current session it answers with is read like any other', async () => {
    door.runCommand.mockResolvedValueOnce(fail({ kind: 'stale_revision', current: session([rawSet]) }));
    const answered = await backendServer.reviseSession(
      { sessionId: ID, baseRevision: 1, sessionDate: '2026-12-08' as CivilDate, sets: [] },
      opts,
    );
    expect(!answered.ok && answered.error.kind === 'stale_revision' && answered.error.current.sets[0]).toEqual({
      id: 's1',
      loadValue: '50',
      reps: 5,
    });
  });
});
