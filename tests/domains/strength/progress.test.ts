// Exercise progress series (WP-101; F-097, ADR-029, D-496; S1 unit): one point per confirmed session at its heaviest
// counted set, in date order. Each test name carries its T id.
import { describe, expect, test } from 'vitest';
import {
  exerciseProgress,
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
const progress = (sessions: WorkoutSession[], exerciseId = BENCH) => exerciseProgress({ exerciseId, sessions });

describe('exercise progress series (WP-101)', () => {
  test('T-307 three sessions with heaviest loads of 80, 85 and 82.5 kg give three points in date order, whatever the input order', () => {
    const a = session('2026-12-01', [
      { load: '70', reps: 5 },
      { load: '80', reps: 5 },
    ]);
    const b = session('2026-12-07', [{ load: '85', reps: 3 }]);
    const c = session('2026-12-14', [{ load: '82.5', reps: 3 }]);
    const input = [c, a, b];
    const points = progress(input);
    expect(points.map((p) => [p.sessionDate, p.loadValue, p.loadUnit])).toEqual([
      ['2026-12-01', '80', 'kg'],
      ['2026-12-07', '85', 'kg'],
      ['2026-12-14', '82.5', 'kg'],
    ]);
    expect(points.map((p) => p.sessionId)).toEqual([a.id, b.id, c.id]);
    // The input array is not reordered.
    expect(input.map((s) => s.id)).toEqual([c.id, a.id, b.id]);
  });

  test('T-307 an exercise with no confirmed session gives no point; other exercises do not count', () => {
    expect(progress([])).toEqual([]);
    expect(progress([session('2026-12-01', [{ load: '100', reps: 5, exercise: SQUAT }])])).toEqual([]);
  });

  test('T-307 a deleted session, a set excluded from comparison and a set without load are not plotted', () => {
    const a = session('2026-12-01', [{ load: '80', reps: 5 }]);
    const gone = session('2026-12-03', [{ load: '120', reps: 1 }], { deletedAt: '2026-12-04T08:00:00.000Z' });
    const b = session('2026-12-07', [
      { load: '100', reps: 1, excluded: true },
      { load: '85', reps: 3 },
    ]);
    const bodyOnly = session('2026-12-09', [{ load: '0', reps: 8 }]);
    const points = progress([a, gone, b, bodyOnly]);
    expect(points.map((p) => p.loadValue)).toEqual(['80', '85']);
  });

  test('T-307 sets of both units are compared in kilograms inside a session; the stored value and unit are returned (BR-015)', () => {
    // 200 lb = 90.718474 kg beats 90 kg.
    const a = session('2026-12-01', [
      { load: '90', reps: 3 },
      { load: '200', reps: 3, unit: 'lb' },
    ]);
    const b = session('2026-12-07', [
      { load: '200', reps: 3, unit: 'lb' },
      { load: '90', reps: 3 },
    ]);
    const c = session('2026-12-08', [
      { load: '200', reps: 3, unit: 'lb' },
      { load: '90.7', reps: 3 },
    ]);
    const [pa, pb, pc] = progress([a, b, c]);
    expect(pa).toMatchObject({ loadValue: '200', loadUnit: 'lb' });
    expect(pb).toMatchObject({ loadValue: '200', loadUnit: 'lb' });
    // 90.7 kg is below 90.718474 kg: the lb set still wins.
    expect(pc).toMatchObject({ loadValue: '200', loadUnit: 'lb' });
  });

  test('T-307 a tie inside a session keeps the earlier set; one session gives a single point', () => {
    const a = session('2026-12-01', [
      { load: '80', reps: 5 },
      { load: '80', reps: 3 },
    ]);
    const points = progress([a]);
    expect(points).toHaveLength(1);
    expect(points[0]?.setId).toBe(a.sets[0]?.id);
  });
});
