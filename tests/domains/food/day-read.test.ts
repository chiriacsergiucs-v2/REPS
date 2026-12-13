// G-026 (C-FO-06): `getFoodDay` asks the backend door for the asked journal date only, so the read does not grow with
// the journal. The filter is an optimisation: row-level security still limits the rows to the owner (ADR-009, QG-13).
// The backend door is replaced by a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';

type Query = (
  table: string,
  columns: string,
  equals?: Readonly<Record<string, string>>,
) => Promise<{ ok: true; value: unknown[] }>;
const query = vi.fn<Query>(async () => ({ ok: true, value: [] }));

vi.mock('../../../src/platform/backend/index.ts', () => ({
  query,
  callFunction: vi.fn(),
}));

const { foodData } = await import('../../../src/domains/food/data/index.ts');
import type { CivilDate } from '../../../src/shared/time.ts';

const DAY = '2026-12-08' as CivilDate;

beforeEach(() => query.mockClear());

describe('G-026 getFoodDay reads one journal date', () => {
  test('the entries and the totals are each asked for the asked journal_date only', async () => {
    const day = await foodData.getFoodDay({ date: DAY });
    expect(day).toEqual({ ok: true, value: { entries: [], totals: { journalDate: DAY, lines: [] } } });
    expect(query).toHaveBeenCalledTimes(2);
    const tables = query.mock.calls.map(([table, , equals]) => ({ table, equals }));
    expect(tables).toEqual(
      expect.arrayContaining([
        { table: 'food_entries', equals: { journal_date: DAY } },
        { table: 'food_day_totals', equals: { journal_date: DAY } },
      ]),
    );
  });

  test('a transport answer from the door stays a typed error', async () => {
    query.mockResolvedValueOnce({ ok: false, error: { kind: 'offline' } } as never);
    expect(await foodData.getFoodDay({ date: DAY })).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});
