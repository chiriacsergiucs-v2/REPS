// Task 460 (questionnaire model and data adapter): the due date from the weekday and the person's civil date, a blank
// answer as a typed "not answered" value, and the backend door with the adapter faked behind it.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { civilDateAt, type CivilDate, type IanaZone, type Instant, type IsoWeekday } from '@reps/shared/time';
import type { Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), run: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.run,
}));

const { answerStatus, answerValue, latestDueDate, coachingQuestionnaire } = await import('@reps/domain-coaching');

const REL = 'aa000000-0000-4000-8000-000000000001' as Uuid;
const date = (d: string) => d as CivilDate;
const row = (over: Record<string, unknown> = {}) =>
  ({
    relationshipId: REL,
    dueDate: date('2026-12-07'),
    questions: ['a', 'b'],
    answers: ['da', null],
    answeredAt: '2026-12-07T10:00:00Z',
    skippedAt: null,
    ...over,
  }) as never;

beforeEach(() => {
  door.query.mockReset();
  door.run.mockReset();
});

describe('latestDueDate', () => {
  // 2026-12-07 is a Monday.
  test.each([
    [1, '2026-12-07', '2026-12-07'],
    [1, '2026-12-13', '2026-12-07'],
    [3, '2026-12-08', '2026-12-02'],
    [3, '2026-12-09', '2026-12-09'],
    [7, '2026-12-13', '2026-12-13'],
    [7, '2026-12-12', '2026-12-06'],
    [5, '2027-01-01', '2027-01-01'],
    [4, '2027-01-01', '2026-12-31'],
  ])('weekday %i on %s is due %s', (weekday, today, due) => {
    expect(latestDueDate(weekday as IsoWeekday, date(today))).toBe(due);
  });

  test('the day is the one in the entry zone, not in UTC', () => {
    const instant = '2026-12-06T23:30:00Z' as Instant; // already Monday in Bucharest
    const local = civilDateAt(instant, 'Europe/Bucharest' as IanaZone);
    const utc = civilDateAt(instant, 'UTC' as IanaZone);
    expect(latestDueDate(1, local)).toBe('2026-12-07');
    expect(latestDueDate(1, utc)).toBe('2026-11-30');
  });
});

describe('answers', () => {
  test('a blank answer is "not answered", never a negative answer', () => {
    expect(answerValue(row(), 0)).toEqual({ kind: 'answered', text: 'da' });
    expect(answerValue(row(), 1)).toEqual({ kind: 'not_answered' });
    expect(answerValue(row({ answers: ['', null] }), 0)).toEqual({ kind: 'not_answered' });
    expect(answerValue(row({ answers: null }), 0)).toEqual({ kind: 'not_answered' });
  });

  test('status: no row or an all-blank row is unanswered; skipped is its own state', () => {
    expect(answerStatus(null)).toBe('unanswered');
    expect(answerStatus(row({ answers: [null, null], answeredAt: null }))).toBe('unanswered');
    expect(answerStatus(row())).toBe('answered');
    expect(answerStatus(row({ answers: null, answeredAt: null, skippedAt: '2026-12-07T10:00:00Z' }))).toBe('skipped');
  });
});

describe('coachingQuestionnaire', () => {
  test('reads the asked pair only, and a fault is typed', async () => {
    door.query.mockResolvedValue({ ok: true, value: [{ relationshipId: 'other' }, { relationshipId: REL, x: 1 }] });
    expect(await coachingQuestionnaire.getQuestionnaire(REL)).toEqual({
      ok: true,
      value: { relationshipId: REL, x: 1 },
    });
    expect(await coachingQuestionnaire.listAnswers(REL)).toEqual({ ok: true, value: [{ relationshipId: REL, x: 1 }] });
    door.query.mockResolvedValue({ ok: false, error: { kind: 'sql_error', sqlstate: 'XX000' } });
    expect(await coachingQuestionnaire.getQuestionnaire(REL)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });

  test('a later save of the same target replaces an older pending one', async () => {
    const opts = { operationId: 'op' as never, accountId: 'me' as never };
    await coachingQuestionnaire.define({ relationshipId: REL, questions: ['a'], weekday: 1, baseRevision: null }, opts);
    await coachingQuestionnaire.answer(
      { relationshipId: REL, dueDate: date('2026-12-07'), answers: [''], baseRevision: 2 },
      opts,
    );
    await coachingQuestionnaire.skip({ relationshipId: REL, dueDate: date('2026-12-07') }, opts);
    const [define, answer, skip] = door.run.mock.calls;
    expect(define?.slice(0, 2)).toEqual([
      'coaching_define_questionnaire',
      { p_relationship_id: REL, p_questions: ['a'], p_weekday: 1, p_base_revision: null },
    ]);
    expect(answer?.[2]).toMatchObject({ operationId: 'op' });
    // Answer and skip of one date overwrite the same thing; another kind of target does not.
    expect(answer?.[2].overwrites).toBe(skip?.[2].overwrites);
    expect(answer?.[2].overwrites).not.toBe(define?.[2].overwrites);
  });
});
