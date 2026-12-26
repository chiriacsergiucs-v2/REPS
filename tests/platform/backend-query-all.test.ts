// Audit batch B043 (P6-19): queryAll reads page by page, ordered by the key, and the first failed page fails the read.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const state = { total: 0, failFrom: Infinity, order: [] as unknown[], ranges: [] as number[][] };

function builder() {
  let from = 0;
  let to = 0;
  const b = {
    select: () => b,
    order(column: string, options: unknown) {
      state.order.push([column, options]);
      return b;
    },
    range(a: number, z: number) {
      [from, to] = [a, z];
      state.ranges.push([a, z]);
      return b;
    },
    abortSignal: () => b,
    then(resolve: (v: unknown) => void) {
      if (from >= state.failFrom) resolve({ data: null, error: { code: 'XX000' }, status: 500 });
      const n = Math.max(0, Math.min(to + 1, state.total) - from);
      resolve({ data: Array.from({ length: n }, (_, i) => ({ id: from + i })), error: null, status: 200 });
    },
  };
  return b;
}
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { stopAutoRefresh: async () => undefined }, from: () => builder() }),
  isAuthApiError: () => false,
}));

const backend = await import('@reps/backend');
backend.configureBackend({
  settings: {
    url: 'https://backend.example.test',
    publishableKey: 'sb_publishable_test',
    basePath: '/REPS/',
    production: false,
    clientBuild: 0,
  },
  sessionStore: { get: () => null, set: () => undefined, remove: () => undefined },
  environment: {
    isOnline: () => true,
    launchLocation: () => null,
    replaceLaunchPath: () => undefined,
    redirectUrl: () => 'https://app.example.test/REPS/',
  },
});

beforeEach(() => {
  Object.assign(state, { total: 0, failFrom: Infinity, order: [], ranges: [] });
  backend.resetBackendForTests();
});

describe('queryAll', () => {
  test.each([0, 499, 500, 1201])('%i rows come back once each, ordered by the key', async (total) => {
    state.total = total;
    const done = await backend.queryAll<{ id: number }>('t', 'id', 'id');
    expect(done.ok && done.value.map((r) => r.id)).toEqual(Array.from({ length: total }, (_, i) => i));
    expect(state.ranges).toHaveLength(Math.floor(total / 500) + 1);
    expect(state.order[0]).toEqual(['id', { ascending: true }]);
  });

  test('a failed later page fails the whole read', async () => {
    state.total = 1201;
    state.failFrom = 500;
    expect(await backend.queryAll('t', 'id', 'id')).toEqual({
      ok: false,
      error: { kind: 'sql_error', sqlstate: 'XX000' },
    });
  });
});
