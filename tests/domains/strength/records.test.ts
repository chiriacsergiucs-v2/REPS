// Personal records (WP-100; F-096, ADR-029, D-495, D-499, D-503; S1 unit): the heaviest load, the best volume of one
// session and the best estimated one-rep max, the new-record mark and the sets that never count. Each test name carries
// its T id.
import { describe, expect, test } from 'vitest';
import {
  exerciseRecords,
  type PerformedSet,
  type WorkoutSession,
} from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId, Uuid } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, Instant } from '../../../apps/web/src/shared/time.ts';

const BENCH = 'eeeeeeee-0000-4000-8000-000000000001' as Uuid;
const SQUAT = 'eeeeeeee-0000-4000-8000-000000000002' as Uuid;
let counter = 0;
const uuid = () => `aaaaaaaa-0000-4000-8000-${String(++counter).padStart(12, '0')}` as Uuid;

type SetSpec = {
  load: string;
  reps: number;
  unit?: 'kg' | 'lb';
  exercise?: Uuid;
  excluded?: boolean;
};
function session(
  date: string,
  specs: SetSpec[],
  extra: { deletedAt?: string; confirmedAt?: string } = {},
): WorkoutSession {
  const sets: PerformedSet[] = specs.map((s, i) => ({
    id: uuid(),
    exerciseId: s.exercise ?? BENCH,
    exerciseName: s.exercise === SQUAT ? 'Genuflexiuni' : 'Împins la piept',
    position: i + 1,
    loadValue: s.load as Decimal,
    loadUnit: s.unit ?? 'kg',
    reps: s.reps,
    excludedFromComparison: s.excluded ?? false,
  }));
  return {
    id: uuid(),
    clientId: 'bbbbbbbb-0000-4000-8000-000000000001' as AccountId,
    sessionDate: date as CivilDate,
    source: 'logged',
    confirmedAt: (extra.confirmedAt ?? `${date}T09:00:00.000Z`) as Instant,
    revision: 1,
    deletedAt: (extra.deletedAt ?? null) as Instant | null,
    sets,
  };
}
const records = (sessions: WorkoutSession[], exerciseId = BENCH) => exerciseRecords({ exerciseId, sessions });

describe('personal records (WP-100)', () => {
  test('T-302 from 80 kg × 5 and 90 kg × 3 the heaviest is 90 kg and the best estimate 99 kg, each with its date', () => {
    const a = session('2026-12-01', [{ load: '80', reps: 5 }]);
    const b = session('2026-12-07', [{ load: '90', reps: 3 }]);
    const r = records([a, b]);
    expect(r.heaviest).toMatchObject({ loadValue: '90', loadUnit: 'kg', sessionId: b.id, sessionDate: '2026-12-07' });
    expect(r.bestEstimate).toMatchObject({ sessionId: b.id, estimate: { value: '99', unit: 'kg' } });
  });

  test('T-302 the best volume is the sum of reps × load of one session: 80 × 5 twice is 800 kg·reps, ahead of 90 × 3', () => {
    const a = session('2026-12-01', [
      { load: '80', reps: 5 },
      { load: '80', reps: 5 },
    ]);
    const b = session('2026-12-07', [{ load: '90', reps: 3 }]);
    const r = records([a, b]);
    expect(r.bestVolume).toEqual({ sessionId: a.id, sessionDate: '2026-12-01', volumeKgReps: '800' });
  });

  test('T-302 a record set deleted gives the next best; a deleted session is not counted', () => {
    const a = session('2026-12-01', [{ load: '80', reps: 5 }]);
    const b = session('2026-12-07', [{ load: '90', reps: 3 }]);
    expect(records([a, b]).heaviest?.loadValue).toBe('90');
    // The set is deleted from its session (D-347 keeps a session non-empty): the records follow the current sets.
    const c = session('2026-12-07', [{ load: '85', reps: 3 }]);
    expect(records([a, c]).heaviest?.loadValue).toBe('85');
    const gone = session('2026-12-09', [{ load: '120', reps: 1 }], { deletedAt: '2026-12-10T08:00:00.000Z' });
    expect(records([a, b, gone]).heaviest?.loadValue).toBe('90');
  });

  test('T-302 sets of both units are compared in kilograms; the stored value and unit are returned unchanged (BR-015)', () => {
    const a = session('2026-12-01', [{ load: '100', reps: 3 }]);
    const b = session('2026-12-07', [{ load: '225', reps: 3, unit: 'lb' }]);
    const r = records([a, b]);
    // 225 lb = 102.05828325 kg > 100 kg.
    expect(r.heaviest).toMatchObject({ loadValue: '225', loadUnit: 'lb', sessionId: b.id });
    // Volume in kg: 3 × 102.05828325 = 306.17484975 (exact, no rounding).
    expect(records([b]).bestVolume?.volumeKgReps).toBe('306.17484975');
    expect(r.bestEstimate?.estimate).toMatchObject({ value: '247.5', unit: 'lb' });
  });

  test('T-303 a set heavier than every earlier set carries the mark; a first set and a tie carry none', () => {
    const first = session('2026-12-01', [{ load: '90', reps: 3 }]);
    const heavier = session('2026-12-07', [{ load: '92.5', reps: 3 }]);
    const tie = session('2026-12-14', [{ load: '92.5', reps: 3 }]);
    const r = records([first, heavier, tie]);
    expect([...r.newRecordSetIds]).toEqual([heavier.sets[0]?.id]);
    // The tie keeps the earlier set as the record.
    expect(r.heaviest?.sessionId).toBe(heavier.id);
  });

  test('T-303 a lighter set with a better estimate carries the mark (D-503); a lighter set with a worse estimate does not', () => {
    const first = session('2026-12-01', [{ load: '90', reps: 3 }]); // estimate 99
    const better = session('2026-12-07', [{ load: '80', reps: 12 }]); // estimate 112, not heavier
    const worse = session('2026-12-14', [{ load: '70', reps: 5 }]); // estimate 81.67
    const r = records([first, better, worse]);
    expect([...r.newRecordSetIds]).toEqual([better.sets[0]?.id]);
    expect(r.heaviest?.sessionId).toBe(first.id);
    expect(r.bestEstimate?.sessionId).toBe(better.id);
  });

  test('T-303 within one session a later set that beats an earlier one is marked; the order of the list given does not matter', () => {
    const s = session('2026-12-01', [
      { load: '60', reps: 5 },
      { load: '70', reps: 5 },
    ]);
    const other = session('2026-11-20', [{ load: '50', reps: 5 }]);
    const forward = records([other, s]);
    const reversed = records([s, other]);
    expect([...forward.newRecordSetIds].sort()).toEqual([s.sets[0]?.id, s.sets[1]?.id].sort());
    expect([...reversed.newRecordSetIds].sort()).toEqual([...forward.newRecordSetIds].sort());
  });

  test('T-304 a set excluded from comparison, a deleted session, another exercise and a load of 0 are never counted', () => {
    const counted = session('2026-12-01', [{ load: '80', reps: 5 }]);
    const noise = session('2026-12-07', [
      { load: '200', reps: 1, excluded: true },
      { load: '300', reps: 1, exercise: SQUAT },
      { load: '0', reps: 10 },
    ]);
    const deleted = session('2026-12-08', [{ load: '250', reps: 1 }], { deletedAt: '2026-12-09T08:00:00.000Z' });
    const r = records([counted, noise, deleted]);
    expect(r.heaviest).toMatchObject({ loadValue: '80', sessionId: counted.id });
    expect(r.bestVolume).toMatchObject({ volumeKgReps: '400', sessionId: counted.id });
    expect(r.bestEstimate?.estimate.value).toBe('93.33');
    expect(r.newRecordSetIds.size).toBe(0);
  });

  test('T-304 no confirmed counted set gives no record and no zero', () => {
    const only = session('2026-12-01', [{ load: '0', reps: 10 }]);
    const r = records([only]);
    expect(r).toMatchObject({ heaviest: null, bestVolume: null, bestEstimate: null });
    expect(records([]).heaviest).toBeNull();
  });

  test('T-304 a set of 13 reps counts for the heaviest load and the volume but has no estimate (D-498)', () => {
    const s = session('2026-12-01', [{ load: '40', reps: 13 }]);
    const r = records([s]);
    expect(r.heaviest?.loadValue).toBe('40');
    expect(r.bestVolume?.volumeKgReps).toBe('520');
    expect(r.bestEstimate).toBeNull();
  });
});
