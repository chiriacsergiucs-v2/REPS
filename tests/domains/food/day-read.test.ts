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

vi.mock('../../../apps/web/src/platform/backend/index.ts', () => ({
  query,
  callFunction: vi.fn(),
}));

const { foodData } = await import('../../../apps/web/src/domains/food/data/index.ts');
import type { AccountId } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate } from '../../../apps/web/src/shared/time.ts';

const DAY = '2026-12-08' as CivilDate;
const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId;
const OTHER = '7c9e6679-7425-40de-944b-e07fc1f90ae7' as AccountId;

beforeEach(() => query.mockClear());

describe('G-026 getFoodDay reads one journal date', () => {
  test('the entries and the totals are each asked for the asked journal_date only', async () => {
    const day = await foodData.getFoodDay({ date: DAY, accountId: ME });
    expect(day).toEqual({ ok: true, value: { entries: [], totals: { journalDate: DAY, lines: [] } } });
    expect(query).toHaveBeenCalledTimes(2);
    const tables = query.mock.calls.map(([table, , equals]) => ({ table, equals }));
    expect(tables).toEqual(
      expect.arrayContaining([
        { table: 'food_entries', equals: { journal_date: DAY, client_id: ME } },
        { table: 'food_day_totals', equals: { journal_date: DAY } },
      ]),
    );
  });

  test('a transport answer from the door stays a typed error', async () => {
    query.mockResolvedValueOnce({ ok: false, error: { kind: 'offline' } } as never);
    expect(await foodData.getFoodDay({ date: DAY, accountId: ME })).toEqual({ ok: false, error: { kind: 'offline' } });
  });
});

describe("G-050 the owner reads hold the owner's rows only", () => {
  const row = (id: string, clientId: AccountId) => ({
    id,
    clientId,
    route: 'energy_only',
    foodName: null,
    labelEnergyValue: '100',
    energyUnit: 'kcal',
    basis: 'whole_portion',
    preparationState: null,
    portionQuantity: null,
    portionMeasure: null,
    energyValue: '100',
    proteinPerBasis: null,
    fatPerBasis: null,
    carbohydratePerBasis: null,
    journalDate: DAY,
    entryZone: 'Europe/Bucharest',
    copiedFrom: null,
    replacedBy: null,
    recordedAt: '2026-12-08T10:00:00.000Z',
    updatedAt: null,
    deletedAt: null,
    revision: 1,
  });

  test('getFoodDay drops a row of another client even if the door returns it', async () => {
    query.mockImplementation(async (table: string) =>
      table === 'food_entries' ? { ok: true, value: [row('own', ME), row('shared', OTHER)] } : { ok: true, value: [] },
    );
    const day = await foodData.getFoodDay({ date: DAY, accountId: ME });
    expect(day.ok && day.value.entries.map((e) => e.id)).toEqual(['own']);
  });

  test("getFoodEntry asks for the id and the owner, and does not return another client's row", async () => {
    query.mockResolvedValueOnce({ ok: true, value: [row('shared', OTHER)] });
    const found = await foodData.getFoodEntry({ entryId: 'shared' as never, accountId: ME });
    expect(found).toEqual({ ok: false, error: { kind: 'not_found' } });
    expect(query).toHaveBeenLastCalledWith('food_entries', expect.any(String), { id: 'shared', client_id: ME });
  });
});
