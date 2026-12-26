// Tasks 783 and 784: a read that reaches MAX_ROWS is truncated, the order and equals filters reach the request, getFasts
// asks newest first, and a stalled read ends as unconfirmed after 30 s. The SDK is replaced by a fake.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const state = {
  rows: [] as unknown[],
  stall: false,
  eq: [] as unknown[],
  order: [] as unknown[],
  range: [] as unknown[],
  aborted: false,
};

function builder() {
  const b = {
    select: () => b,
    eq(column: string, value: string) {
      state.eq.push([column, value]);
      return b;
    },
    order(column: string, options: unknown) {
      state.order.push([column, options]);
      return b;
    },
    range(from: number, to: number) {
      state.range.push([from, to]);
      return b;
    },
    abortSignal(signal: AbortSignal) {
      signal.addEventListener('abort', () => (state.aborted = true));
      return b;
    },
    then(resolve: (v: unknown) => void) {
      if (!state.stall) resolve({ data: state.rows, error: null, status: 200 });
    },
  };
  return b;
}
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { stopAutoRefresh: async () => undefined }, from: () => builder() }),
  isAuthApiError: () => false,
}));

const backend = await import('@reps/backend');
const { foodData } = await import('../../packages/domain-food/src/data/index.ts');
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

const many = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }));

beforeEach(() => {
  Object.assign(state, { rows: [], stall: false, eq: [], order: [], range: [], aborted: false });
  backend.resetBackendForTests();
});
afterEach(() => vi.useRealTimers());

describe('row limit and order', () => {
  test('999 rows are returned and 1000 rows are truncated', async () => {
    expect(backend.MAX_ROWS).toBe(1000);
    state.rows = many(999);
    const under = await backend.query('food_entries', 'id');
    expect(under.ok && under.value.length).toBe(999);
    state.rows = many(1000);
    expect(await backend.query('food_entries', 'id')).toEqual({ ok: false, error: { kind: 'truncated' } });
  });

  test('equals and order are sent to the server', async () => {
    await backend.query('t', 'id', { a: '1', b: '2' }, undefined, { column: 'c', ascending: false });
    expect(state.eq).toEqual([
      ['a', '1'],
      ['b', '2'],
    ]);
    expect(state.order).toEqual([['c', { ascending: false }]]);
  });

  test('getFasts asks newest first and a truncated read stays truncated in the domain', async () => {
    state.rows = [
      { id: 'old', startedAt: '2026-12-01T08:00:00+00:00', endedAt: null },
      { id: 'new', startedAt: '2026-12-05T08:00:00+00:00', endedAt: null },
    ];
    const done = await foodData.getFasts();
    expect(state.order).toEqual([['started_at', { ascending: false }]]);
    // The newest page only.
    expect(state.range).toEqual([[0, 99]]);
    expect(done.ok && done.value.map((f) => f.id)).toEqual(['new', 'old']);
    state.rows = many(1000);
    expect(await foodData.getFasts()).toEqual({ ok: false, error: { kind: 'truncated' } });
  });
});

describe('a stalled read', () => {
  test('answers unconfirmed after 30 s and is aborted', async () => {
    vi.useFakeTimers();
    state.stall = true;
    let answer: unknown = 'pending';
    void backend.query('food_entries', 'id').then((r) => (answer = r));
    await vi.advanceTimersByTimeAsync(29_999);
    expect(answer).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    expect(answer).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(state.aborted).toBe(true);
  });
});
