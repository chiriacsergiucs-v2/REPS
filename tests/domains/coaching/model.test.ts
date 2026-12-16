// coaching model unit tests (test-matrix.md): T-240 selectComparisonSets over TV-016 (C-CH-12, D-353, D-346, D-350) and
// T-107 the whitespace-only text rule (BR-028; the server half is in supabase/tests/coaching_notes.sql), plus the comment
// audience (D-327, AC-F069-05).
import { describe, expect, test } from 'vitest';
import { commentAudience, selectComparisonSets, sendableText } from '../../../apps/web/src/domains/coaching/index.ts';
import type { Connection } from '../../../apps/web/src/domains/consent/index.ts';
import type { PerformedSet, WorkoutSession } from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, Instant } from '../../../apps/web/src/shared/time.ts';

const ANA = '0a0a0a0a-0000-4000-8000-0000000000a0' as AccountId;
const ROW = '7e000000-0000-4000-8000-00000000e001' as Uuid;
const SQUAT = '7e000000-0000-4000-8000-00000000e002' as Uuid;
let n = 0;
const id = (): Uuid => `7e5e0000-0000-4000-8000-${String((n += 1)).padStart(12, '0')}` as Uuid;

const set = (over: Partial<PerformedSet> = {}): PerformedSet => ({
  id: id(),
  exerciseId: ROW,
  position: 1,
  loadValue: '30' as Decimal,
  loadUnit: 'kg',
  reps: 8,
  exerciseName: 'Ramat cu haltera',
  excludedFromComparison: false,
  ...over,
});
const session = (date: string, sets: PerformedSet[], confirmedAt = `${date}T17:00:00.000Z`): WorkoutSession => ({
  id: id(),
  clientId: ANA,
  sessionDate: date as CivilDate,
  source: 'logged',
  confirmedAt: confirmedAt as Instant,
  revision: 1,
  deletedAt: null,
  sets,
});

describe('T-240 selectComparisonSets', () => {
  test('TV-016: 8 Dec compares with 7 Dec 30 kg × 8', () => {
    const dec7 = session('2026-12-07', [set({ reps: 8 })]);
    const dec8 = session('2026-12-08', [set({ reps: 10 })]);
    const out = selectComparisonSets(dec8, [dec8, dec7]);
    expect(out[ROW]?.sessionDate).toBe('2026-12-07');
    expect(out[ROW]?.sets.map((s) => [s.loadValue, s.loadUnit, s.reps])).toEqual([['30', 'kg', 8]]);
  });

  test('no earlier session of the exercise: null; a later session is never "previous"', () => {
    const dec8 = session('2026-12-08', [set({ reps: 10 }), set({ exerciseId: SQUAT, exerciseName: 'Genuflexiuni' })]);
    const dec9 = session('2026-12-09', [set({ reps: 12 })]);
    const out = selectComparisonSets(dec8, [dec9, dec8]);
    expect(out[ROW]).toBeNull();
    expect(out[SQUAT]).toBeNull();
  });

  test('excluded sets are skipped; a session whose sets of the exercise are all excluded does not count (D-346)', () => {
    const dec6 = session('2026-12-06', [set({ reps: 6 })]);
    const dec7 = session('2026-12-07', [set({ reps: 99, excludedFromComparison: true })]);
    const dec8 = session('2026-12-08', [set({ reps: 10 })]);
    const out = selectComparisonSets(dec8, [dec8, dec7, dec6]);
    expect(out[ROW]?.sessionDate).toBe('2026-12-06');
    expect(out[ROW]?.sets.map((s) => s.reps)).toEqual([6]);
  });

  test('same date: the earlier confirmation is previous (D-350); deleted sessions are ignored', () => {
    const morning = session('2026-12-08', [set({ reps: 5 })], '2026-12-08T07:00:00.000Z');
    const gone = {
      ...session('2026-12-08', [set({ reps: 7 })], '2026-12-08T09:00:00.000Z'),
      deletedAt: '2026-12-08T10:00:00.000Z' as Instant,
    };
    const evening = session('2026-12-08', [set({ reps: 10 })], '2026-12-08T18:00:00.000Z');
    const out = selectComparisonSets(evening, [evening, gone, morning]);
    expect(out[ROW]?.sets.map((s) => s.reps)).toEqual([5]);
  });
});

describe('T-107 sendableText', () => {
  test('whitespace-only text cannot be sent; text is trimmed', () => {
    expect(sendableText('')).toBeNull();
    expect(sendableText('   \n\t ')).toBeNull();
    expect(sendableText('  +2 repetări la 30 kg \n')).toBe('+2 repetări la 30 kg');
  });
});

describe('commentAudience (D-327)', () => {
  const base = (over: Partial<Connection>): Connection => ({
    relationshipId: id(),
    myPosition: 'client',
    clientId: ANA,
    trainerId: '0c0c0c0c-0000-4000-8000-00000000a1e0' as AccountId,
    clientName: null,
    clientEmail: 'ana@exemplu.ro',
    clientLabel: null,
    trainerName: 'Alex',
    trainerEmail: 'alex@exemplu.ro',
    acceptedAt: '2026-12-07T09:00:00.000Z' as Instant,
    grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
    ...over,
  });
  test('names each trainer the client shares workouts with now; otherwise nobody', () => {
    expect(
      commentAudience([
        base({}),
        base({ trainerName: null, trainerEmail: 'bia@exemplu.ro' }),
        base({
          trainerName: 'Dan',
          grants: { workouts: { state: 'not_shared', version: 2 }, nutrition: { state: 'shared', version: 1 } },
        }),
        base({ myPosition: 'trainer', trainerName: 'Eu' }),
      ]),
    ).toEqual(['Alex', 'bia@exemplu.ro']);
    expect(commentAudience([])).toEqual([]);
  });
});
