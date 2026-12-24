// Task 704 and Task 699: configureBackend, captureLaunchLink and the injected SessionStore and Environment of
// @reps/backend, and the shared adoption of a sign-in link in currentSession. The SDK is replaced by a fake.
import { beforeEach, describe, expect, test, vi } from 'vitest';

const auth = {
  signInWithOtp: vi.fn(async () => ({ error: null })),
  setSession: vi.fn(async (tokens: { access_token: string; refresh_token: string }) => ({
    data: {
      session: {
        user: { id: 'acc-1', email: 'a@example.test' },
        expires_at: 2_000_000_000,
        access_token: tokens.access_token,
      },
    } as {
      session: unknown;
    },
    error: null as null | { name: string; status: number },
  })),
  getSession: vi.fn(async () => ({ data: { session: null as unknown }, error: null })),
  signOut: vi.fn(async () => ({ error: null })),
  stopAutoRefresh: vi.fn(async () => undefined),
};
const createClient = vi.fn(() => ({ auth }));
vi.mock('@supabase/supabase-js', () => ({ createClient, isAuthApiError: () => false }));

type Backend = typeof import('@reps/backend');
let backend: Backend;

const settings = {
  url: 'https://backend.example.test',
  publishableKey: 'sb_publishable_test',
  basePath: '/REPS/',
  production: false,
  clientBuild: 7,
};

function fakes(
  over: {
    online?: boolean;
    hash?: string;
    pathname?: string;
    search?: string;
    stored?: string | null;
    requested?: string;
  } = {},
) {
  const store = new Map<string, string>();
  if (over.stored) store.set('reps-auth', over.stored);
  // A link signs in without a question only where this device asked for its email (ADR-050).
  if (over.requested) store.set('reps-auth-requested-email', over.requested);
  const sessionStore = {
    get: vi.fn((key: string) => store.get(key) ?? null),
    set: vi.fn((key: string, value: string) => void store.set(key, value)),
    remove: vi.fn((key: string) => void store.delete(key)),
  };
  const environment = {
    isOnline: vi.fn(() => over.online ?? true),
    launchLocation: vi.fn(() =>
      over.hash === undefined
        ? null
        : { hash: over.hash, pathname: over.pathname ?? '/REPS/', search: over.search ?? '' },
    ),
    replaceLaunchPath: vi.fn(),
    redirectUrl: vi.fn(() => 'https://app.example.test/REPS/'),
  };
  return { sessionStore, environment, store };
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.resetModules();
  auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
  backend = await import('@reps/backend');
});

describe('the door before configureBackend', () => {
  test('is not configured and sends nothing', async () => {
    expect(backend.backendConfigured()).toBe(false);
    expect(backend.deviceOnline()).toBe(true);
    expect(backend.storedSession()).toBeNull();
    expect(await backend.currentSession()).toEqual({ ok: true, value: null });
    expect(await backend.requestEmailCode('a@example.test')).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(createClient).not.toHaveBeenCalled();
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });
});

describe('configureBackend', () => {
  test('an empty url or key keeps the door unconfigured', () => {
    const f = fakes();
    backend.configureBackend({ settings: { ...settings, url: '' }, ...f });
    expect(backend.backendConfigured()).toBe(false);
    backend.configureBackend({ settings: { ...settings, publishableKey: '' }, ...f });
    expect(backend.backendConfigured()).toBe(false);
  });

  test('configured, the settings are served and the session is read from the injected store', () => {
    const stored = JSON.stringify({ user: { id: 'acc-9', email: 'x@example.test' }, expires_at: 2_000_000_000 });
    const f = fakes({ stored });
    backend.configureBackend({ settings, ...f });
    expect(backend.backendConfigured()).toBe(true);
    expect(backend.backendSettings()).toEqual(settings);
    expect(backend.storedSession()).toEqual({
      accountId: 'acc-9',
      email: 'x@example.test',
      expiresAt: new Date(2_000_000_000 * 1000).toISOString(),
    });
    expect(f.sessionStore.get).toHaveBeenCalledWith('reps-auth');
  });

  test('a store that throws or holds garbage is no session', () => {
    const f = fakes();
    f.sessionStore.get.mockImplementation(() => {
      throw new Error('blocked');
    });
    backend.configureBackend({ settings, ...f });
    expect(backend.storedSession()).toBeNull();
    f.sessionStore.get.mockImplementation(() => '{not json');
    expect(backend.storedSession()).toBeNull();
  });

  test('an offline environment sends nothing', async () => {
    const f = fakes({ online: false });
    backend.configureBackend({ settings, ...f });
    expect(backend.deviceOnline()).toBe(false);
    expect(await backend.requestEmailCode('a@example.test')).toEqual({ ok: false, error: { kind: 'offline' } });
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });

  test('the SDK is given the injected store: sign-out removes the session through it', async () => {
    const f = fakes({ stored: '{"user":{"id":"acc-1"}}' });
    backend.configureBackend({ settings, ...f });
    await backend.endSession();
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(f.sessionStore.remove).toHaveBeenCalledWith('reps-auth');
    expect(f.store.has('reps-auth')).toBe(false);
  });

  test('the sign-in request names the link target of the environment', async () => {
    backend.configureBackend({ settings, ...fakes() });
    await backend.requestEmailCode('a@example.test');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@example.test',
      options: { shouldCreateUser: true, emailRedirectTo: 'https://app.example.test/REPS/' },
    });
  });
});

describe('captureLaunchLink', () => {
  test('takes the tokens from the launch location and removes them with replaceLaunchPath', async () => {
    const f = fakes({
      hash: '#access_token=AT&refresh_token=RT&type=signup',
      pathname: '/REPS/',
      search: '?a=1',
      requested: 'a@example.test',
    });
    backend.configureBackend({ settings, ...f });
    expect(f.environment.replaceLaunchPath).toHaveBeenCalledOnce();
    expect(f.environment.replaceLaunchPath).toHaveBeenCalledWith('/REPS/?a=1');
    const answer = await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(answer).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-1' }) });
  });

  test('an expired-link error is removed from the address and gives no tokens', async () => {
    const f = fakes({ hash: '#error=access_denied&error_code=otp_expired' });
    backend.configureBackend({ settings, ...f });
    expect(f.environment.replaceLaunchPath).toHaveBeenCalledOnce();
    await backend.currentSession();
    expect(auth.setSession).not.toHaveBeenCalled();
  });

  test('an app fragment, an empty fragment and no location are left alone', () => {
    for (const over of [{ hash: '#zi' }, { hash: '' }, {}]) {
      const f = fakes(over);
      backend.configureBackend({ settings, ...f });
      expect(f.environment.replaceLaunchPath).not.toHaveBeenCalled();
    }
  });

  test('a history that throws still lets the session be taken from the link', async () => {
    const f = fakes({ hash: '#access_token=AT&refresh_token=RT' });
    f.environment.replaceLaunchPath.mockImplementation(() => {
      throw new Error('no history');
    });
    backend.configureBackend({ settings, ...f });
    await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledOnce();
  });
});

describe('Task 699: currentSession shared link adoption', () => {
  test('two concurrent calls with one launch link both answer the link session, adopting once', async () => {
    const f = fakes({ hash: '#access_token=AT&refresh_token=RT', requested: 'a@example.test' });
    backend.configureBackend({ settings, ...f });
    const [first, second] = await Promise.all([backend.currentSession(), backend.currentSession()]);
    const expected = { ok: true, value: expect.objectContaining({ accountId: 'acc-1', email: 'a@example.test' }) };
    expect(first).toEqual(expected);
    expect(second).toEqual(expected);
    // Read once by the client that keeps nothing, adopted once: two calls, one adoption.
    expect(auth.setSession).toHaveBeenCalledTimes(2);
    expect(auth.getSession).not.toHaveBeenCalled();
  });

  test('a refused link falls back to the stored session', async () => {
    auth.setSession.mockResolvedValueOnce({ data: { session: null }, error: { name: 'AuthApiError', status: 400 } });
    auth.getSession.mockResolvedValue({
      data: { session: { user: { id: 'acc-stored', email: 's@example.test' }, expires_at: 2_000_000_000 } },
      error: null,
    });
    backend.configureBackend({ settings, ...fakes({ hash: '#access_token=AT&refresh_token=RT' }) });
    const answer = await backend.currentSession();
    expect(answer).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-stored' }) });
    expect(auth.getSession).toHaveBeenCalledOnce();
  });

  test('a refused link falls back for concurrent calls too', async () => {
    auth.setSession.mockResolvedValueOnce({ data: { session: null }, error: { name: 'AuthApiError', status: 400 } });
    backend.configureBackend({ settings, ...fakes({ hash: '#access_token=AT&refresh_token=RT' }) });
    const [first, second] = await Promise.all([backend.currentSession(), backend.currentSession()]);
    expect(first).toEqual({ ok: true, value: null });
    expect(second).toEqual({ ok: true, value: null });
  });

  test('a link that could not be sent is unconfirmed, not a signed-out answer', async () => {
    auth.setSession.mockResolvedValueOnce({
      data: { session: null },
      error: { name: 'AuthRetryableFetchError', status: 0 },
    });
    backend.configureBackend({ settings, ...fakes({ hash: '#access_token=AT&refresh_token=RT' }) });
    expect(await backend.currentSession()).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });
});
