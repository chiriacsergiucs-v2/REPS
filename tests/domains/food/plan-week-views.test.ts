// weekPlan, sparklineLines and readTrendSummary (ADR-041: the plan and trends screens of both apps), and the chart axis top.
import { describe, expect, test, vi } from 'vitest';
import { readTrendSummary, sparklineLines, weekPlan, type MealPlan } from '@reps/domain-food';
import { niceMax } from '@reps/shared/chart';
import type { CivilDate } from '@reps/shared/time';

const plan = (id: string, weekStart: string, status: 'draft' | 'active') =>
  ({ id, weekStart, status }) as unknown as MealPlan;

describe('weekPlan', () => {
  test('the active plan of the week, else the newest, else null', () => {
    const plans = [
      plan('a', '2026-12-07', 'active'),
      plan('b', '2026-12-07', 'draft'),
      plan('c', '2026-12-14', 'draft'),
    ];
    expect(weekPlan(plans, '2026-12-07')?.id).toBe('a');
    expect(weekPlan([...plans, plan('d', '2026-12-14', 'draft')], '2026-12-14')?.id).toBe('d');
    expect(weekPlan(plans, '2026-12-21')).toBeNull();
  });
});

describe('sparklineLines', () => {
  const box = { width: 100, height: 50, pad: 5 };

  test('points are placed by date and value, so a gap shows as distance', () => {
    const lines = sparklineLines(
      [
        { date: '2026-12-01', value: 0, average: 5 },
        { date: '2026-12-02', value: 10, average: 5 },
        { date: '2026-12-05', value: 10, average: 5 },
      ],
      box,
    );
    expect(lines).toEqual({ value: '5.0,45.0 27.5,5.0 95.0,5.0', average: '5.0,25.0 27.5,25.0 95.0,25.0' });
  });

  test('one point sits in the middle and is written twice', () => {
    expect(sparklineLines([{ date: '2026-12-01', value: 7, average: 7 }], box)).toEqual({
      value: '50.0,25.0 50.0,25.0',
      average: '50.0,25.0 50.0,25.0',
    });
  });
});

describe('niceMax', () => {
  test.each([
    [0, 1],
    [-3, 1],
    [Number.NaN, 1],
    [1, 1],
    [1.2, 2],
    [3, 5],
    [7, 10],
    [101, 200],
    [2400, 5000],
  ])('%s → %s', (max, top) => expect(niceMax(max)).toBe(top));
});

describe('readTrendSummary', () => {
  test('a failed series read is returned as it is, and one read covers the range', async () => {
    const getDailySeries = vi.fn().mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    const done = await readTrendSummary({ getDailySeries }, '2026-12-10' as CivilDate, 7);
    expect(done).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(getDailySeries).toHaveBeenCalledExactlyOnceWith('2026-12-04', '2026-12-10');
  });

  test('a range without days has no logged day and is not enough', async () => {
    const getDailySeries = vi.fn().mockResolvedValue({ ok: true, value: [] });
    const done = await readTrendSummary({ getDailySeries }, '2026-12-10' as CivilDate, 7);
    expect(done.ok && [done.value.loggedDays, done.value.enough]).toEqual([0, false]);
    expect(getDailySeries).toHaveBeenCalledTimes(1);
  });
});
