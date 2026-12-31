// Task 869 (ledger A9-13): the coaching data adapter with the backend door faked. Covers the time sort of notes and
// comments, the session filter kept on the device, and the typed answers of the two function reads.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const door = vi.hoisted(() => ({ query: vi.fn(), callFunction: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  callFunction: door.callFunction,
  runCommand: door.runCommand,
}));

const { overwrites } = await import('@reps/backend');
const { coachingData, coachingPlans } = await import('@reps/domain-coaching');

const SESSION = 'bb000000-0000-4000-8000-000000000001' as never;

beforeEach(() => {
  door.query.mockReset();
  door.callFunction.mockReset();
});

describe('coachingData reads', () => {
  test('comments of the asked session only, oldest first', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        { id: '3', sessionId: SESSION, createdAt: '2026-12-03T10:00:00.000Z' },
        { id: 'x', sessionId: 'other', createdAt: '2026-12-01T10:00:00.000Z' },
        { id: '1', sessionId: SESSION, createdAt: '2026-12-01T10:00:00.000Z' },
      ],
    });
    const done = await coachingData.listSessionComments({ sessionId: SESSION });
    expect(done.ok && done.value.map((c) => c.id)).toEqual(['1', '3']);
  });

  test('a read fault is unconfirmed, not a SQLSTATE', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'sql_error', sqlstate: 'XX000' } });
    expect(await coachingData.listSessionComments({ sessionId: SESSION })).toEqual({
      ok: false,
      error: { kind: 'unconfirmed' },
    });
  });

  test('unread counts: a body without ok is unauthenticated; recording a display that is refused is denied', async () => {
    door.callFunction.mockResolvedValueOnce({ kind: 'answer', body: { ok: false } });
    expect(await coachingData.listUnreadNotes()).toEqual({ ok: false, error: { kind: 'unauthenticated' } });
    door.callFunction.mockResolvedValueOnce({ kind: 'answer', body: { ok: false } });
    expect(await coachingData.recordNoteDisplayed({ noteId: SESSION })).toEqual({
      ok: false,
      error: { kind: 'denied' },
    });
  });
});

describe('coachingData.countSessionNotes', () => {
  test('maps each row to its session and sends the asked ids; a session with none has no entry', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: [{ sessionId: SESSION, noteCount: 2 }] });
    const done = await coachingData.countSessionNotes({ sessionIds: [SESSION] });
    expect(done).toEqual({ ok: true, value: new Map([[SESSION, 2]]) });
    expect(door.callFunction).toHaveBeenLastCalledWith('coaching_session_note_counts', { p_session_ids: [SESSION] });
  });

  test.each([
    ['a refused read', { kind: 'error', error: { kind: 'offline' } }],
    ['an answer that is not a list', { kind: 'answer', body: { ok: false } }],
  ])('%s is an error, never a zero count', async (_name, outcome) => {
    door.callFunction.mockResolvedValue(outcome);
    expect((await coachingData.countSessionNotes({ sessionIds: [SESSION] })).ok).toBe(false);
  });
});

describe('coaching plan reads and the date move (Task 1044)', () => {
  const TRAINER = 'cc000000-0000-4000-8000-000000000001' as never;
  const PLAN = 'dd000000-0000-4000-8000-000000000001' as never;

  test('one plan’s assignments: one newest-first page, shown soonest first', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        { id: 'b', dueDate: '2026-12-20', assignedAt: '2026-12-01T00:00:00.000Z' },
        { id: 'a', dueDate: '2026-12-10', assignedAt: '2026-12-01T00:00:00.000Z' },
      ],
    });
    const done = await coachingPlans.listAssignments({ trainerId: TRAINER, planId: PLAN });
    expect(done.ok && done.value.map((a) => a.id)).toEqual(['a', 'b']);
    const [table, , equals, between, order, page] = door.query.mock.calls[0] ?? [];
    expect([table, equals, between, order, page]).toEqual([
      'coaching_plan_assignments',
      { trainer_id: TRAINER, plan_id: PLAN },
      undefined,
      { column: 'due_date', ascending: false },
      { from: 0, size: 500 },
    ]);
  });

  test('plans are joined to the latest-version view', async () => {
    door.query.mockResolvedValue({ ok: true, value: [] });
    await coachingPlans.listPlans({ trainerId: TRAINER });
    expect(door.query.mock.calls.map(([table]) => table)).toEqual(['coaching_plans', 'coaching_plan_latest_versions']);
  });

  test('a date move is one command that supersedes an older move of the same assignment', async () => {
    const opts = { operationId: 'op' as never, accountId: TRAINER };
    await coachingPlans.moveAssignment({ assignmentId: PLAN, dueDate: '2026-12-12' as never }, opts);
    expect(door.runCommand).toHaveBeenCalledWith(
      'coaching_move_assignment',
      { p_assignment_id: PLAN, p_due_date: '2026-12-12' },
      { ...opts, overwrites: overwrites('planAssignment', PLAN) },
    );
  });
});

describe('the client’s assigned workouts', () => {
  const CLIENT_ID = 'cc000000-0000-4000-8000-000000000002' as never;

  test('reads only the plans and versions the assignments name', async () => {
    const row = (id: string, planId: string) => ({
      id,
      planId,
      clientId: CLIENT_ID,
      version: 1,
      dueDate: '2026-12-10',
      assignedAt: '2026-12-01T10:00:00Z',
    });
    door.query.mockImplementation(async (table: string) => {
      if (table === 'coaching_plan_assignments') return { ok: true, value: [row('a1', 'p1'), row('a2', 'p1')] };
      if (table === 'coaching_plans') return { ok: true, value: [{ id: 'p1', name: 'Picioare' }] };
      return { ok: true, value: [{ planId: 'p1', version: 1, content: { exercises: [] } }] };
    });
    const done = await coachingPlans.listAssignedWorkouts({ clientId: CLIENT_ID });
    expect(done.ok && done.value.map((w) => w.name)).toEqual(['Picioare', 'Picioare']);
    const filterOf = (table: string) => door.query.mock.calls.find((call) => call[0] === table)?.[2];
    expect(filterOf('coaching_plans')).toEqual({ id: ['p1'] });
    expect(filterOf('coaching_plan_versions')).toEqual({ plan_id: ['p1'] });
  });
});
