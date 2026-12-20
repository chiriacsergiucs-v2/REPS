// Task 336 (PF-111): comparePlan marks a plan version against a performed session.
import { describe, expect, test } from 'vitest';
import { comparePlan, type PlanVersion } from '@reps/domain-coaching/model';
import type { WorkoutSession } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` as Uuid;
const [A, B, C, D, E] = [id(1), id(2), id(3), id(4), id(5)];

function session(
  sets: Array<{ exerciseId: Uuid; load?: string; unit?: 'kg' | 'lb'; position?: number }>,
): WorkoutSession {
  return {
    id: id(100),
    clientId: id(101),
    sessionDate: '2026-12-10',
    source: 'logged',
    confirmedAt: '2026-12-10T10:00:00Z',
    revision: 1,
    deletedAt: null,
    sets: sets.map((s, i) => ({
      id: id(200 + i),
      exerciseId: s.exerciseId,
      position: s.position ?? i + 1,
      loadValue: (s.load ?? '50') as Decimal,
      loadUnit: s.unit ?? 'kg',
      reps: 5,
      exerciseName: 'x',
      excludedFromComparison: false,
    })),
  } as unknown as WorkoutSession;
}

describe('comparePlan', () => {
  test('marks done with the set count', () => {
    expect(comparePlan({ exercises: [{ exerciseId: A }] }, session([{ exerciseId: A }, { exerciseId: A }]))).toEqual([
      { exerciseId: A, mark: 'done', setCount: 2, loadAsPlanned: null },
    ]);
  });

  test('marks skipped when nothing was performed', () => {
    expect(comparePlan({ exercises: [{ exerciseId: A }] }, session([{ exerciseId: B }]))[0]).toEqual({
      exerciseId: A,
      mark: 'skipped',
    });
  });

  test('marks replaced by an accepted substitute that the plan does not list', () => {
    const plan: PlanVersion = { exercises: [{ exerciseId: A, substituteIds: [B] }] };
    expect(comparePlan(plan, session([{ exerciseId: B }, { exerciseId: B }]))).toEqual([
      { exerciseId: A, mark: 'replaced', replacedBy: B, setCount: 2 },
    ]);
  });

  test('a substitute that is itself planned does not replace', () => {
    const plan: PlanVersion = { exercises: [{ exerciseId: A, substituteIds: [B] }, { exerciseId: B }] };
    expect(comparePlan(plan, session([{ exerciseId: B }])).map((m) => m.mark)).toEqual(['skipped', 'done']);
  });

  test('one substitute replaces only one exercise', () => {
    const plan: PlanVersion = {
      exercises: [
        { exerciseId: A, substituteIds: [C] },
        { exerciseId: B, substituteIds: [C] },
      ],
    };
    expect(comparePlan(plan, session([{ exerciseId: C }])).map((m) => m.mark)).toEqual(['replaced', 'skipped']);
  });

  test('marks added for an exercise performed but not planned', () => {
    expect(comparePlan({ exercises: [] }, session([{ exerciseId: A }]))).toEqual([
      { exerciseId: A, mark: 'added', setCount: 1 },
    ]);
  });

  test('an empty plan and an empty session', () => {
    expect(comparePlan({ exercises: [] }, session([]))).toEqual([]);
    expect(comparePlan({ exercises: [{ exerciseId: A }, { exerciseId: B }] }, session([])).map((m) => m.mark)).toEqual([
      'skipped',
      'skipped',
    ]);
    expect(comparePlan({ exercises: [] }, session([{ exerciseId: A }])).map((m) => m.mark)).toEqual(['added']);
  });

  test('a planned load equals the performed load only with the same decimal text and unit', () => {
    const plan = (value: string, unit: 'kg' | 'lb'): PlanVersion => ({
      exercises: [{ exerciseId: A, load: { value: value as Decimal, unit } }],
    });
    const loadAsPlanned = (p: PlanVersion, s: WorkoutSession) => {
      const mark = comparePlan(p, s)[0];
      return mark?.mark === 'done' ? mark.loadAsPlanned : 'not done';
    };
    expect(loadAsPlanned(plan('50', 'kg'), session([{ exerciseId: A, load: '50' }]))).toBe(true);
    expect(loadAsPlanned(plan('50', 'kg'), session([{ exerciseId: A, load: '50.5' }]))).toBe(false);
    expect(loadAsPlanned(plan('50', 'kg'), session([{ exerciseId: A, load: '50', unit: 'lb' }]))).toBe(false);
    expect(loadAsPlanned(plan('50', 'kg'), session([{ exerciseId: A, load: '50.0' }]))).toBe(false);
    expect(
      loadAsPlanned(
        plan('50', 'kg'),
        session([
          { exerciseId: A, load: '50' },
          { exerciseId: A, load: '55' },
        ]),
      ),
    ).toBe(false);
  });

  test('the result lists planned exercises in plan order, then added ones in first-performed order', () => {
    const plan: PlanVersion = { exercises: [{ exerciseId: A }, { exerciseId: B }, { exerciseId: C }] };
    const marks = comparePlan(
      plan,
      session([
        { exerciseId: E, position: 1 },
        { exerciseId: C, position: 2 },
        { exerciseId: D, position: 3 },
        { exerciseId: E, position: 4 },
        { exerciseId: A, position: 5 },
      ]),
    );
    expect(marks.map((m) => [m.exerciseId, m.mark])).toEqual([
      [A, 'done'],
      [B, 'skipped'],
      [C, 'done'],
      [E, 'added'],
      [D, 'added'],
    ]);
  });
});
