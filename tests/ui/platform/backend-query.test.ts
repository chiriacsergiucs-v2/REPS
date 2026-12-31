// G-026: the backend door's read takes optional equality filters and applies each one to the request (PostgREST
// `column=eq.value`). It narrows what is asked for; row-level security still decides what may be read (ADR-009). The
// SDK is replaced by a fake: no request leaves.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { webEnvironment, webSessionStore } from '../../../apps/web/src/platform/setup.ts';

const calls: { from: string[]; select: string[]; eq: [string, string][]; in: [string, string[]][] } = {
  from: [],
  select: [],
  eq: [],
  in: [],
};

/** A thenable query builder, as the SDK's: `select`, `eq` and `abortSignal` chain, awaiting it answers. */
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
    in(column: string, values: string[]) {
      calls.in.push([column, values]);
      return b;
    },
    abortSignal() {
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
/** The backend settings of these tests (Task 704: injected into the door, no longer read from config.ts). */
const settings = {
  url: 'https://backend.example.test',
  publishableKey: 'sb_publishable_test',
  basePath: '/REPS/',
  production: false,
  clientBuild: 0,
};

const backend = await import('@reps/backend');
backend.configureBackend({ settings, sessionStore: webSessionStore, environment: webEnvironment });

beforeEach(() => {
  calls.from = [];
  calls.select = [];
  calls.eq = [];
  calls.in = [];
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

  test('a list value narrows the read to one of the values, in one request', async () => {
    await backend.query('food_catalog_products', 'id', { id: ['a', 'b'] });
    expect(calls.from).toEqual(['food_catalog_products']);
    expect(calls.in).toEqual([['id', ['a', 'b']]]);
    expect(calls.eq).toEqual([]);
  });
});
