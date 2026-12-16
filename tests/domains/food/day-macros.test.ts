// Task 77 (C-FO-32): getDayMacros reads the one journal date from `food_day_macro_totals`, maps `total_unrounded` to a
// canonical decimal and the counts to numbers, and answers offline or unauthenticated as typed errors. The backend door
// is replaced by a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';

type Query = (
  table: string,
  columns: string,
  equals?: Readonly<Record<string, string>>,
) => Promise<{ ok: true; value: unknown[] } | { ok: false; error: unknown }>;
const query = vi.fn<Query>(async () => ({ ok: true, value: [] }));

vi.mock('../../../apps/web/src/platform/backend/index.ts', () => ({
  query,
  callFunction: vi.fn(),
}));

const { foodData } = await import('../../../apps/web/src/domains/food/data/index.ts');
import type { AccountId } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const DAY = '2026-12-08' as CivilDate;
const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;

beforeEach(() => query.mockReset());

describe('C-FO-32 getDayMacros', () => {
  test('asks the view for the one journal date and maps the rows', async () => {
    query.mockResolvedValueOnce({
      ok: true,
      value: [
        { journalDate: DAY, macro: 'carbohydrate', total: '12.500000', entriesWithValue: '2', entriesWithout: '1' },
        { journalDate: DAY, macro: 'protein', total: '30.000', entriesWithValue: 3, entriesWithout: 0 },
        { journalDate: DAY, macro: 'fat', total: '0', entriesWithValue: 0, entriesWithout: 3 },
        { journalDate: '2026-12-09', macro: 'fat', total: '9', entriesWithValue: 1, entriesWithout: 0 },
      ],
    });
    const day = await foodData.getDayMacros({ date: DAY, accountId: ME });
    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]?.[0]).toBe('food_day_macro_totals');
    expect(query.mock.calls[0]?.[2]).toEqual({ journal_date: DAY });
    expect(day).toEqual({
      ok: true,
      value: {
        journalDate: DAY,
        lines: [
          { macro: 'carbohydrate', total: '12.5', entriesWithValue: 2, entriesWithout: 1 },
          { macro: 'protein', total: '30', entriesWithValue: 3, entriesWithout: 0 },
          { macro: 'fat', total: '0', entriesWithValue: 0, entriesWithout: 3 },
        ],
      },
    });
  });

  test('a day with no rows has no lines', async () => {
    query.mockResolvedValueOnce({ ok: true, value: [] });
    expect(await foodData.getDayMacros({ date: DAY, accountId: ME })).toEqual({
      ok: true,
      value: { journalDate: DAY, lines: [] },
    });
  });

  test('offline stays a typed error', async () => {
    query.mockResolvedValueOnce({ ok: false, error: { kind: 'offline' } });
    expect(await foodData.getDayMacros({ date: DAY, accountId: ME })).toEqual({
      ok: false,
      error: { kind: 'offline' },
    });
  });

  test('unauthenticated stays typed, and a database error is read as unauthenticated', async () => {
    query.mockResolvedValueOnce({ ok: false, error: { kind: 'unauthenticated' } });
    expect(await foodData.getDayMacros({ date: DAY, accountId: ME })).toEqual({
      ok: false,
      error: { kind: 'unauthenticated' },
    });
    query.mockResolvedValueOnce({ ok: false, error: { kind: 'sql_error', sqlstate: '42501' } });
    expect(await foodData.getDayMacros({ date: DAY, accountId: ME })).toEqual({
      ok: false,
      error: { kind: 'unauthenticated' },
    });
  });
});
