// ADR-007 R-03 (G-108): the hosted free plan's sign-in email carries a link, not the code. The sign-in request names
// this app's start page as the link target, and a link opened at launch starts the session from the URL fragment, which
// is removed from the address bar before anything else reads it. The SDK is replaced by a fake: no request leaves.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { webEnvironment, webSessionStore } from '../../../apps/web/src/platform/setup.ts';

const auth = {
  signInWithOtp: vi.fn(async () => ({ error: null })),
  setSession: vi.fn(async ({ access_token }: { access_token: string }) => ({
    data: { session: { user: { id: 'acc-1', email: 'a@example.test' }, expires_at: 2_000_000_000, access_token } },
    error: null,
  })),
  getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
  stopAutoRefresh: vi.fn(async () => undefined),
};

vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth }), isAuthApiError: () => false }));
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
});
afterEach(() => window.history.replaceState(null, '', '/'));

describe('ADR-007 R-03 sign-in link', () => {
  test('the code request names the app start page as the link target', async () => {
    await backend.requestEmailCode('a@example.test');
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'a@example.test',
      options: { shouldCreateUser: true, emailRedirectTo: `${window.location.origin}/REPS/` },
    });
  });

  test('a link opened at launch starts the session and leaves no token in the address bar', async () => {
    window.history.replaceState(null, '', '/REPS/#access_token=AT&refresh_token=RT&type=signup');
    backend.captureLaunchLink();
    expect(window.location.hash).toBe('');
    expect(window.location.pathname).toBe('/REPS/');
    const restored = await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(restored).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-1' }) });
    await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledTimes(1);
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

  // Task 712: a link that arrives while the app runs takes the launch link's path (the phone's warm start).
  test('acceptSignInLink adopts the tokens of a link that arrives while running, once, and answers the session', async () => {
    const answered = await backend.acceptSignInLink({
      hash: '#access_token=AT&refresh_token=RT&type=magiclink',
      pathname: '/',
      search: '',
    });
    expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'AT', refresh_token: 'RT' });
    expect(answered).toEqual({ ok: true, value: expect.objectContaining({ accountId: 'acc-1' }) });
    await backend.currentSession();
    expect(auth.setSession).toHaveBeenCalledTimes(1); // the tokens were taken once, none are kept
  });

  test('acceptSignInLink does nothing for a fragment without tokens', async () => {
    for (const hash of ['', '#zi', '#error=access_denied&error_code=otp_expired', '#access_token=A']) {
      expect(await backend.acceptSignInLink({ hash, pathname: '/', search: '' })).toBeNull();
    }
    expect(auth.setSession).not.toHaveBeenCalled();
    expect(auth.getSession).not.toHaveBeenCalled();
  });
});
