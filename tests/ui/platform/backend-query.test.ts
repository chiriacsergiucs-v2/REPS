// G-026: the backend door's read takes optional equality filters and applies each one to the request (PostgREST
// `column=eq.value`). It narrows what is asked for; row-level security still decides what may be read (ADR-009). The
// SDK is replaced by a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const calls: { from: string[]; select: string[]; eq: [string, string][] } = { from: [], select: [], eq: [] };

/** A thenable query builder, as the SDK's: `select` and `eq` chain, awaiting it answers. */
function builder() {
  const b = {
    select(columns: string) {
      calls.select.push(columns);
      return b;
    },
    eq(column: string, value: string) {
      calls.eq.push([column, value]);
      return b;
    },
    then(resolve: (v: { data: unknown[]; error: null; status: number }) => void) {
      resolve({ data: [{ id: 'r1' }], error: null, status: 200 });
    },
  };
  return b;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: { stopAutoRefresh: async () => undefined },
    from: (table: string) => {
      calls.from.push(table);
      return builder();
    },
  }),
  isAuthApiError: () => false,
}));
vi.mock('../../../apps/web/src/platform/config.ts', () => ({
  config: { basePath: '/RitM/', backendUrl: 'https://backend.example.test', backendKey: 'sb_publishable_test' },
}));

const backend = await import('../../../apps/web/src/platform/backend/index.ts');

beforeEach(() => {
  calls.from = [];
  calls.select = [];
  calls.eq = [];
  backend.resetBackendForTests();
});

describe('G-026 backend door query filters', () => {
  test('each equality filter is applied to the read', async () => {
    const rows = await backend.query('food_entries', 'id', { journal_date: '2026-12-08' });
    expect(rows).toEqual({ ok: true, value: [{ id: 'r1' }] });
    expect(calls.from).toEqual(['food_entries']);
    expect(calls.select).toEqual(['id']);
    expect(calls.eq).toEqual([['journal_date', '2026-12-08']]);
  });

  test('without filters the read is unchanged', async () => {
    await backend.query('food_entries', 'id');
    expect(calls.eq).toEqual([]);
  });
});
