// ADR-007 R-03 (G-108): the hosted free plan's sign-in email carries a link, not the code. The sign-in request names
// this app's start page as the link target, and a link opened at launch starts the session from the URL fragment, which
// is removed from the address bar before anything else reads it. The SDK is replaced by a fake: no request leaves.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { webEnvironment, webSessionStore } from '../../../apps/web/src/platform/setup.ts';

const NO_SESSION: { data: { session: unknown }; error: unknown } = { data: { session: null }, error: null };
const auth = {
  signInWithOtp: vi.fn(async () => ({ error: null })),
  setSession: vi.fn(async ({ access_token }: { access_token: string }) => ({
    data: { session: { user: { id: 'acc-1', email: 'a@example.test' }, expires_at: 2_000_000_000, access_token } },
    error: null,
  })),
  getSession: vi.fn(async () => NO_SESSION),
  signOut: vi.fn(async () => ({ error: null })),
  dispose: vi.fn(async () => undefined),
  stopAutoRefresh: vi.fn(async () => undefined),
};

type Storage = { getItem(key: string): string | null; setItem(key: string, value: string): void };
/** The storage each client was built with, in order. */
const storages: Storage[] = [];
vi.mock('@supabase/supabase-js', () => ({
  createClient: (_url: string, _key: string, options: { auth: { storage: Storage } }) => {
    storages.push(options.auth.storage);
    return { auth };
  },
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
  vi.clearAllMocks();
  backend.resetBackendForTests();
  storages.length = 0;
});
afterEach(() => {
  window.history.replaceState(null, '', '/');
  window.localStorage.clear();
});

describe('ADR-007 R-03 sign-in link', () => {
  test('the code request names the app start page as the link target', async () => {
    await backend.requestEmailCode('a@example.test');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@example.test',
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/REPS/` },
    });
  });

  test('a link opened at launch for the requested email starts the session and leaves no token in the address bar', async () => {
    window.history.replaceState(null, '', '/REPS/#access_token=AT&refresh_token=RT&type=signup');
    await backend.requestEmailCode('A@example.test');
    backend.captureLaunchLink();
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/REPS/');
    const restored = await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(restored).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-1' }) });
    expect(backend.linkedAccount()).toBeNull();
    expect(window.localStorage.getItem(backend.REQUESTED_EMAIL_KEY)).toBeNull();
    await backend.currentSession();
    // The link's account is read by the client that keeps nothing, then adopted: once each, never again.
    expect(auth.setSession).toHaveBeenCalledTimes(2);
  });

  test('an expired link is removed from the address bar and the stored session is used', async () => {
    window.history.replaceState(null, '', '/REPS/#error=access_denied&error_code=otp_expired');
    backend.captureLaunchLink();
    expect(window.location.hash).toBe('');
    expect(await backend.currentSession()).toEqual({ ok: true, value: null });
    expect(auth.setSession).not.toHaveBeenCalled();
  });

  test('an app fragment that is not an auth answer is left alone', () => {
    window.history.replaceState(null, '', '/REPS/jurnal#zi');
    backend.captureLaunchLink();
    expect(window.location.hash).toBe('#zi');
    expect(backend.linkTokens('#access_token=A')).toBeNull();
  });
});

describe('ADR-007 R-04 a link never changes the account silently', () => {
  const session = (id: string) => ({
    user: { id, email: `${id}@example.test` },
    expires_at: 2_000_000_000,
    access_token: `${id}-AT`,
    refresh_token: `${id}-RT`,
  });
  /** The device holds `id`'s session, and the app is opened from a link (of `acc-1`). */
  const openLinkOver = (id: string) => {
    window.localStorage.setItem(backend.SESSION_STORAGE_KEY, JSON.stringify(session(id)));
    auth.getSession.mockResolvedValue({ data: { session: session(id) }, error: null });
    window.history.replaceState(null, '', '/REPS/#access_token=AT&refresh_token=RT&type=magiclink');
    backend.captureLaunchLink();
  };
  afterEach(() => auth.getSession.mockResolvedValue(NO_SESSION));

  test('the stored session of another account stays and the link waits for an answer', async () => {
    openLinkOver('acc-2');
    const [first, second] = await Promise.all([backend.currentSession(), backend.currentSession()]);
    expect(first).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-2' }) });
    expect(second).toEqual(first);
    expect(backend.linkedAccount()).toMatchObject({ accountId: 'acc-1', email: 'a@example.test' });
    // Only the client that keeps its session in memory was given the link's tokens.
    expect(auth.setSession).toHaveBeenCalledTimes(1);
    expect(storages).toHaveLength(2);
    storages[1]?.setItem(backend.SESSION_STORAGE_KEY, 'probe');
    expect(backend.storedSession()?.accountId).toBe('acc-2');
  });

  test('keeping the account forgets the link', async () => {
    openLinkOver('acc-2');
    await backend.currentSession();
    backend.dismissLinkedAccount();
    expect(backend.linkedAccount()).toBeNull();
    expect((await backend.adoptLinkedAccount()).ok).toBe(false);
    expect(auth.setSession).toHaveBeenCalledTimes(1);
  });

  test('choosing the link account signs in to it once', async () => {
    openLinkOver('acc-2');
    await backend.currentSession();
    await backend.endSession();
    expect(await backend.adoptLinkedAccount()).toEqual({
      ok: true,
      value: expect.objectContaining({ accountId: 'acc-1' }),
    });
    expect(auth.setSession).toHaveBeenCalledTimes(2);
    expect(backend.linkedAccount()).toBeNull();
  });

  test('a link of the same account is adopted without a question', async () => {
    openLinkOver('acc-1');
    expect(await backend.currentSession()).toEqual({
      ok: true,
      value: expect.objectContaining({ accountId: 'acc-1' }),
    });
    expect(backend.linkedAccount()).toBeNull();
    expect(auth.setSession).toHaveBeenCalledTimes(2);
  });

  test('a stored session the server has ended does not hold back a link for the requested email', async () => {
    await backend.requestEmailCode('a@example.test');
    openLinkOver('acc-2');
    auth.getSession.mockResolvedValue({ data: { session: null }, error: { name: 'AuthApiError', status: 400 } });
    expect(await backend.currentSession()).toEqual({
      ok: true,
      value: expect.objectContaining({ accountId: 'acc-1' }),
    });
    expect(backend.linkedAccount()).toBeNull();
  });
});

describe('ADR-050 a link on a device with no session', () => {
  const openLink = () => {
    window.history.replaceState(null, '', '/REPS/#access_token=AT&refresh_token=RT&type=magiclink');
    backend.captureLaunchLink();
  };

  test.each([
    ['nothing was requested', null],
    ['a code was requested for another email', 'b@example.test'],
  ])('asks when %s, and declining stores nothing', async (_, requested) => {
    if (requested) await backend.requestEmailCode(requested);
    openLink();
    expect(await backend.currentSession()).toEqual({ ok: true, value: null });
    expect(backend.linkedAccount()).toMatchObject({ email: 'a@example.test' });
    backend.dismissLinkedAccount();
    expect(window.localStorage.getItem(backend.SESSION_STORAGE_KEY)).toBeNull();
    expect(auth.setSession).toHaveBeenCalledTimes(1);
  });

  test('sign-out removes the requested email', async () => {
    await backend.requestEmailCode('a@example.test');
    await backend.endSession();
    expect(window.localStorage.getItem(backend.REQUESTED_EMAIL_KEY)).toBeNull();
  });
});
