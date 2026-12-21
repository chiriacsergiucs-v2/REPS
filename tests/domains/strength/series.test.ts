// Task 819 (ledger S38): strengthSeriesReads.getDailySeries counts live sessions and sets per day, drops deleted
// sessions, out-of-range days and sets excluded from comparison, sorts oldest first and passes a read fault through.
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { CivilDate } from '@reps/shared/time';
import { backendServer, strengthSeriesReads } from '@reps/domain-strength';

const day = (raw: string) => raw as CivilDate;
const session = (sessionDate: string, sets: boolean[], deletedAt: string | null = null) => ({
  sessionDate,
  deletedAt,
  sets: sets.map((excludedFromComparison) => ({ excludedFromComparison })),
});

afterEach(() => vi.restoreAllMocks());

describe('strengthSeriesReads.getDailySeries', () => {
  test('counts per day, skips deleted, out-of-range and excluded sets, oldest first', async () => {
    vi.spyOn(backendServer, 'listSessions').mockResolvedValue({
      ok: true,
      value: [
        session('2026-12-10', [false, true, false]),
        session('2026-12-08', [false]),
        session('2026-12-10', [false]),
        session('2026-12-09', [false], '2026-12-09T10:00:00.000Z'),
        session('2026-12-20', [false]),
      ],
    } as never);
    const done = await strengthSeriesReads.getDailySeries(day('2026-12-08'), day('2026-12-12'));
    expect(done).toEqual({
      ok: true,
      value: [
        { sessionDate: '2026-12-08', sessionCount: 1, setCount: 1 },
        { sessionDate: '2026-12-10', sessionCount: 2, setCount: 3 },
      ],
    });
  });

  test('a read fault is passed through', async () => {
    vi.spyOn(backendServer, 'listSessions').mockResolvedValue({ ok: false, error: { kind: 'transport' } } as never);
    expect(await strengthSeriesReads.getDailySeries(day('2026-12-08'), day('2026-12-12'))).toEqual({
      ok: false,
      error: { kind: 'transport' },
    });
  });
});
