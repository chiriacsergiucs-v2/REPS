// Task 819 (ledger S38), ledger P6-21: strengthSeriesReads.getDailySeries reads the day counts from
// `strength_daily_series` and passes a read fault through. The counting is tested in supabase/tests.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { CivilDate } from '@reps/shared/time';

const door = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  callFunction: door.callFunction,
}));

const { strengthSeriesReads } = await import('@reps/domain-strength');

const day = (raw: string) => raw as CivilDate;

beforeEach(() => door.callFunction.mockReset());

describe('strengthSeriesReads.getDailySeries', () => {
  test('asks the database for the range and returns its days', async () => {
    const days = [{ sessionDate: '2026-12-08', sessionCount: 1, setCount: 1 }];
    door.callFunction.mockResolvedValue({ kind: 'answer', body: days });
    const done = await strengthSeriesReads.getDailySeries(day('2026-12-08'), day('2026-12-12'));
    expect(done).toEqual({ ok: true, value: days });
    expect(door.callFunction).toHaveBeenCalledWith('strength_daily_series', {
      p_from: '2026-12-08',
      p_to: '2026-12-12',
    });
  });

  test('a read fault is passed through', async () => {
    door.callFunction.mockResolvedValue({ kind: 'offline' });
    expect(await strengthSeriesReads.getDailySeries(day('2026-12-08'), day('2026-12-12'))).toEqual({
      ok: false,
      error: { kind: 'offline' },
    });
  });
});
