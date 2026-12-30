// Task 869 (ledger A9-13): the coaching data adapter with the backend door faked. Covers the time sort of notes and
// comments, the session filter kept on the device, and the typed answers of the two function reads.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const door = vi.hoisted(() => ({ query: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  callFunction: door.callFunction,
}));

const { coachingData } = await import('@reps/domain-coaching');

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
