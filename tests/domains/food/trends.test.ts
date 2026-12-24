// Task 132: the trend model (exponential moving average, best and worst day) and its read, with the series faked.
import { describe, expect, test, vi } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { trendOf, type TrendDay } from '../../../packages/domain-food/src/model/trends.ts';
import type { FoodGoal } from '../../../packages/domain-food/src/model/goals.ts';
import { readFoodTrend } from '../../../packages/domain-food/src/data/trends.ts';

const date = (v: string) => v as CivilDate;
const num = (v: string) => v as Decimal;
const day = (d: string, value: string, target: string | null = null): TrendDay => ({
  date: date(d),
  value: num(value),
  target: target === null ? null : num(target),
});

describe('trendOf', () => {
  test('averages with alpha 2/(N+1), from the first logged day, in any input order', () => {
    const trend = trendOf([day('2026-12-03', '200'), day('2026-12-01', '100'), day('2026-12-05', '100')], 7, 4);
    expect(trend.kind === 'trend' && trend.points.map((p) => p.average)).toEqual(['100', '125', '118.75']);
  });

  test('has no binary-float drift', () => {
    const trend = trendOf([day('2026-12-01', '0.1'), day('2026-12-02', '0.2'), day('2026-12-03', '0.3')], 7, 10);
    expect(trend.kind === 'trend' && trend.points.map((p) => p.average)).toEqual(['0.1', '0.125', '0.16875']);
  });

  test('keeps a constant series constant over 90 days', () => {
    const days = Array.from({ length: 90 }, (_, i) =>
      day(new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), '37.5'),
    );
    const trend = trendOf(days, 90, 6);
    expect(trend.kind === 'trend' && trend.points.every((p) => p.average === '37.5')).toBe(true);
  });

  test('ranks by distance from each day target; a tie keeps the earliest date', () => {
    const trend = trendOf(
      [
        day('2026-12-01', '2100', '2000'),
        day('2026-12-02', '1900', '2000'),
        day('2026-12-03', '2600', '2000'),
        day('2026-12-04', '9000'),
      ],
      7,
      2,
    );
    expect(trend).toMatchObject({
      best: { date: '2026-12-01', distance: '100' },
      worst: { date: '2026-12-03', distance: '600' },
    });
  });

  test('no target gives no best and worst; no day gives the empty value', () => {
    expect(trendOf([day('2026-12-01', '1')], 7, 2)).toMatchObject({ best: null, worst: null });
    expect(trendOf([], 7, 2)).toEqual({ kind: 'empty' });
  });
});

describe('readFoodTrend', () => {
  const goal: FoodGoal = {
    id: 'g' as Uuid,
    clientId: 'c' as AccountId,
    setBy: 'c' as AccountId,
    energy: { value: num('2000'), unit: 'kcal' },
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
    effectiveFrom: date('2026-12-02'),
    revision: 1,
  };
  const request = { to: date('2026-12-07'), range: 7, goals: [goal], places: 2 } as const;
  const seriesDay = (d: string, total: string) => ({
    totals: {
      journalDate: date(d),
      lines: [{ unit: 'kcal' as const, totalUnrounded: num(total), entryCount: 1 }],
    },
    macros: {
      journalDate: date(d),
      lines: [{ macro: 'protein' as const, total: num('0'), entriesWithValue: 0, entriesWithout: 1 }],
    },
  });
  const getDailySeries = vi.fn().mockResolvedValue({
    ok: true,
    value: [seriesDay('2026-12-01', '1500'), seriesDay('2026-12-02', '2100')],
  });

  test('reads the range ending on the date and targets a day only once a goal applies', async () => {
    const result = await readFoodTrend({ ...request, measure: { energy: 'kcal' } }, { getDailySeries });
    expect(getDailySeries).toHaveBeenCalledWith('2026-12-01', '2026-12-07');
    expect(result).toMatchObject({ ok: true, value: { best: { date: '2026-12-02' }, worst: { date: '2026-12-02' } } });
  });

  test('a year is 365 days ending on the date (audit N57)', async () => {
    await readFoodTrend({ ...request, range: 365, measure: { energy: 'kcal' } }, { getDailySeries });
    expect(getDailySeries).toHaveBeenCalledWith('2025-12-08', '2026-12-07');
  });

  test('a macro no entry carries is empty, never 0', async () => {
    const result = await readFoodTrend({ ...request, measure: { macro: 'protein' } }, { getDailySeries });
    expect(result).toEqual({ ok: true, value: { kind: 'empty' } });
  });

  test('passes a failed read on as its typed error', async () => {
    const failed = vi.fn().mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    const result = await readFoodTrend({ ...request, measure: { energy: 'kcal' } }, { getDailySeries: failed });
    expect(result).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});
