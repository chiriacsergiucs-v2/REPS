// G-012: the backend SDK loads on first use in its own chunk. When that chunk cannot be loaded nothing was sent, so
// commands and the email-code requests answer `offline` and session restore `unconfirmed` (D-317); the next call loads
// it again, and a session listener asked for meanwhile is registered once a later load succeeds. No request leaves:
// the SDK is a fake whose module load fails while `failLoad` is set.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const state = vi.hoisted(() => ({ failLoad: true, loads: 0 }));
const auth = {
  signInWithOtp: vi.fn(async () => ({ error: null })),
  verifyOtp: vi.fn(async () => ({ data: { session: null }, error: null })),
  getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: unsubscribed } } })),
  stopAutoRefresh: vi.fn(async () => undefined),
};
const unsubscribed = vi.fn();
const rpcCall = vi.fn();
/** As the SDK's rpc builder: awaitable, and takes an abort signal (D-451). */
const rpc = (...args: unknown[]) => {
  rpcCall(...args);
  const answer = Promise.resolve({ data: 1, error: null, status: 200 });
  return Object.assign(answer, { abortSignal: () => answer });
};

/** Registered afresh per test (below) so each test starts with an SDK chunk that has not loaded. */
const sdkModule = () => {
  state.loads += 1;
  if (state.failLoad) throw new Error('chunk not loaded');
  return { createClient: () => ({ auth, rpc }), isAuthApiError: () => false };
};
/** The backend settings of these tests (Task 704: injected into the door, no longer read from config.ts). */
const settings = {
  url: 'https://backend.example.test',
  publishableKey: 'sb_publishable_test',
  basePath: '/RitM/',
  production: false,
  clientBuild: 0,
};

/** A fresh backend module and SDK mock per test: nothing loaded yet. */
let backend: typeof import('@ritm/backend');

beforeEach(async () => {
  vi.clearAllMocks();
  state.failLoad = true;
  vi.resetModules();
  vi.doMock('@supabase/supabase-js', sdkModule);
  backend = await import('@ritm/backend');
  // The web set-up is loaded after the reset, so it configures this test's fresh door.
  const { webEnvironment, webSessionStore } = await import('../../../apps/web/src/platform/setup.ts');
  backend.configureBackend({ settings, sessionStore: webSessionStore, environment: webEnvironment });
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('G-012 the SDK chunk fails to load', () => {
  test('N: commands, reads and the email-code requests answer offline; session restore answers unconfirmed', async () => {
    expect(await backend.callFunction('f', {})).toEqual({ kind: 'offline' });
    expect(await backend.query('t', '*')).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(await backend.requestEmailCode('a@example.test')).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(await backend.verifyEmailCode('a@example.test', '123456')).toEqual({
      ok: false,
      error: { kind: 'offline' },
    });
    expect(await backend.currentSession()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    expect(rpcCall).not.toHaveBeenCalled();
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  test('P: the next call loads the chunk again and is sent', async () => {
    const before = state.loads;
    expect(await backend.callFunction('f', {})).toEqual({ kind: 'offline' });
    state.failLoad = false;
    expect(await backend.callFunction('f', {})).toEqual({ kind: 'answer', body: 1 });
    expect(state.loads).toBeGreaterThan(before + 1);
    expect(rpcCall).toHaveBeenCalledTimes(1);
  });

  test('P: a session listener asked for while the load fails is registered once a later load succeeds', async () => {
    const notify = vi.fn();
    backend.onSessionChange(notify);
    await settle();
    expect(auth.onAuthStateChange).not.toHaveBeenCalled();
    state.failLoad = false;
    await backend.callFunction('f', {});
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1);
  });

  test('N: a listener cancelled before the SDK loads is never registered', async () => {
    const stop = backend.onSessionChange(vi.fn());
    await settle();
    stop();
    state.failLoad = false;
    await backend.callFunction('f', {});
    expect(auth.onAuthStateChange).not.toHaveBeenCalled();
  });

  test('P: a listener whose load succeeds late is registered once, and its stop unsubscribes', async () => {
    state.failLoad = false;
    const stop = backend.onSessionChange(vi.fn());
    await backend.callFunction('f', {});
    await settle();
    expect(auth.onAuthStateChange).toHaveBeenCalledTimes(1);
    stop();
    expect(unsubscribed).toHaveBeenCalledTimes(1);
  });

  test('N: a waiting listener whose registration throws does not turn a loaded SDK into offline', async () => {
    backend.onSessionChange(vi.fn());
    await settle();
    auth.onAuthStateChange.mockImplementationOnce(() => {
      throw new Error('listener refused');
    });
    state.failLoad = false;
    expect(await backend.callFunction('f', {})).toEqual({ kind: 'answer', body: 1 });
    expect(rpcCall).toHaveBeenCalledTimes(1);
  });
});
