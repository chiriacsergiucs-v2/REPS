// G-010 (D-451): a command or sign-in request that is sent and never answered ends after 30 seconds as `Unconfirmed`
// (safe to retry with the same operation id, ADR-010, BR-019) and is aborted; reads keep their behaviour. The SDK is
// replaced by a fake whose requests never answer; fake timers move the clock. No request leaves.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { webEnvironment, webSessionStore } from '../../../apps/web/src/platform/setup.ts';

const state = {
  aborted: false,
  signal: null as AbortSignal | null,
  never: true,
  answer: { data: 1 as unknown, error: null as { code: string } | null, status: 200 },
};
const never = () => new Promise<never>(() => undefined);

/** A thenable PostgREST-style builder whose request never answers; `abortSignal` is recorded. */
function rpcBuilder() {
  const b = {
    abortSignal(signal: AbortSignal) {
      state.signal = signal;
      signal.addEventListener('abort', () => (state.aborted = true));
      return b;
    },
    then(resolve: (v: unknown) => void, reject: (e: unknown) => void) {
      return state.never ? never().then(resolve, reject) : Promise.resolve(state.answer).then(resolve);
    },
  };
  return b;
}

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      stopAutoRefresh: async () => undefined,
      signInWithOtp: () => (state.never ? never() : Promise.resolve({ error: null })),
      verifyOtp: () => (state.never ? never() : Promise.resolve({ data: { session: null }, error: null })),
    },
    rpc: () => rpcBuilder(),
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
  vi.useFakeTimers();
  state.aborted = false;
  state.signal = null;
  state.never = true;
  state.answer = { data: 1, error: null, status: 200 };
  backend.resetBackendForTests();
});
afterEach(() => vi.useRealTimers());

describe('G-010 request timeout (D-451)', () => {
  test('the timeout is 30 seconds', () => {
    expect(backend.REQUEST_TIMEOUT_MS).toBe(30_000);
  });

  test('a command that is never answered ends as unconfirmed after 30 s and is aborted', async () => {
    let outcome: unknown = 'pending';
    void backend.callFunction('food_save_entry', {}).then((o) => (outcome = o));
    await vi.advanceTimersByTimeAsync(29_999);
    expect(outcome).toBe('pending');
    expect(state.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(outcome).toEqual({ kind: 'unconfirmed' });
    expect(state.aborted).toBe(true);
  });

  test('an answer inside the window is returned and no timer is left', async () => {
    state.never = false;
    const outcome = await backend.callFunction('food_save_entry', {});
    expect(outcome).toEqual({ kind: 'answer', body: 1 });
    expect(vi.getTimerCount()).toBe(0);
  });

  test.each([
    [503, 'PGRST000', { kind: 'unconfirmed' }],
    [504, 'PGRST003', { kind: 'unconfirmed' }],
    [502, 'BAD_GATEWAY', { kind: 'unconfirmed' }],
    [400, '23514', { kind: 'sql_error', sqlstate: '23514' }],
  ])('HTTP %i with code %s', async (status, code, expected) => {
    state.never = false;
    state.answer = { data: null, error: { code }, status };
    expect(await backend.callFunction('food_save_entry', {})).toEqual(expected);
  });

  test('a sign-in code request and a code check that are never answered end as unconfirmed after 30 s', async () => {
    let requested: unknown = 'pending';
    let verified: unknown = 'pending';
    void backend.requestEmailCode('a@example.test').then((r) => (requested = r));
    void backend.verifyEmailCode('a@example.test', '123456').then((r) => (verified = r));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(requested).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(verified).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });
});
