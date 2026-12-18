// Tasks 712 and 722: links that reach the running app. A sign-in link goes to @reps/backend once and is not kept; an
// invitation link of the build's web address hands its token on; every other link is ignored. No token is ever logged.
import type { BackendSession } from '@reps/backend';

type UrlListener = (event: { url: string }) => void;
const mockRemove = jest.fn();
const mockAddEventListener = jest.fn<{ remove: jest.Mock }, [string, UrlListener]>(() => ({ remove: mockRemove }));
const mockClearInitialURL = jest.fn();
const mockAcceptSignInLink = jest.fn();

jest.mock('expo-linking', () => ({
  addEventListener: (name: string, listener: UrlListener) => mockAddEventListener(name, listener),
  clearInitialURL: () => mockClearInitialURL(),
}));
jest.mock('@reps/backend', () => ({ acceptSignInLink: (location: unknown) => mockAcceptSignInLink(location) }));

const ROOT = 'https://example.test/REPS';
const SESSION: BackendSession = {
  accountId: '11111111-1111-4111-8111-111111111111' as BackendSession['accountId'],
  email: 'ana@exemplu.ro',
  expiresAt: '2030-01-01T00:00:00.000Z' as BackendSession['expiresAt'],
};
const TOKEN = 'a'.repeat(43);
const saved = process.env.EXPO_PUBLIC_WEB_ORIGIN;

function load(root: string | null = ROOT) {
  if (root === null) Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
  else process.env.EXPO_PUBLIC_WEB_ORIGIN = root;
  jest.resetModules();
  return jest.requireActual<typeof import('../../src/platform/links.ts')>('../../src/platform/links.ts');
}
const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

let warn: jest.SpyInstance;
beforeEach(() => {
  jest.clearAllMocks();
  mockAcceptSignInLink.mockResolvedValue({ ok: true, value: SESSION });
  warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
  if (saved === undefined) Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
  else process.env.EXPO_PUBLIC_WEB_ORIGIN = saved;
});

describe('sign-in link while the app runs (Task 712)', () => {
  const link = 'reps://#access_token=AT&refresh_token=RT&type=magiclink';

  it('hands the fragment to the door once and tells the listener the session', async () => {
    const links = load();
    const seen: BackendSession[] = [];
    links.onSignInLink((s) => seen.push(s));
    links.handleIncomingUrl(link);
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledWith({
      hash: '#access_token=AT&refresh_token=RT&type=magiclink',
      search: '',
      pathname: '/',
    });
    expect(seen).toEqual([SESSION]);
  });

  it('handles a second delivery of the same link once, and a different link again', async () => {
    const links = load();
    links.handleIncomingUrl(link);
    links.handleIncomingUrl(link);
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledTimes(1);
    links.handleIncomingUrl('reps:///#access_token=AT2&refresh_token=RT2');
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledTimes(2);
  });

  it('ignores links of another scheme, host or path, and links without a fragment', async () => {
    const links = load();
    for (const url of [
      'https://example.test/#access_token=AT&refresh_token=RT',
      'exp://#access_token=AT&refresh_token=RT',
      'reps://journal#access_token=AT&refresh_token=RT',
      'reps://host/path#access_token=AT&refresh_token=RT',
      'reps://',
      'reps://?x=1',
    ]) {
      links.handleIncomingUrl(url);
    }
    await flush();
    expect(mockAcceptSignInLink).not.toHaveBeenCalled();
  });

  it('tells nobody when the door took no session (an expired link) and logs only a code when it throws', async () => {
    const links = load();
    const seen: BackendSession[] = [];
    links.onSignInLink((s) => seen.push(s));
    mockAcceptSignInLink.mockResolvedValueOnce(null);
    links.handleIncomingUrl('reps://#error=access_denied&error_code=otp_expired');
    await flush();
    mockAcceptSignInLink.mockRejectedValueOnce(new Error('AT RT'));
    links.handleIncomingUrl('reps://#access_token=B&refresh_token=C');
    await flush();
    expect(seen).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('sign_in_link_failed'));
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/access_token|refresh_token|AT RT/);
  });

  it('ignores the link while someone is signed in, never adopting its tokens, and takes it once nobody is', async () => {
    const links = load();
    let signedIn = true;
    links.setSignedInProbe(() => signedIn);
    links.handleIncomingUrl(link);
    await flush();
    expect(mockAcceptSignInLink).not.toHaveBeenCalled();
    signedIn = false;
    links.handleIncomingUrl(link); // the ignored delivery was not marked as seen
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledTimes(1);
  });

  it('lets the same link be tried again when nothing started (offline, expired) or the door threw', async () => {
    const links = load();
    mockAcceptSignInLink.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    links.handleIncomingUrl(link);
    await flush();
    mockAcceptSignInLink.mockRejectedValueOnce(new Error('x'));
    links.handleIncomingUrl(link);
    await flush();
    links.handleIncomingUrl(link);
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledTimes(3);
    links.handleIncomingUrl(link); // a started session marks it as handled
    await flush();
    expect(mockAcceptSignInLink).toHaveBeenCalledTimes(3);
  });

  it('keeps a session that arrived before anyone listened for the first listener only', async () => {
    const links = load();
    links.handleIncomingUrl(link);
    await flush();
    const first = jest.fn();
    const second = jest.fn();
    links.onSignInLink(first);
    links.onSignInLink(second);
    expect(first).toHaveBeenCalledWith(SESSION);
    expect(second).not.toHaveBeenCalled();
  });
});

describe('invitation link (Task 722)', () => {
  it('hands on the token of <web root>/invitatie#token', () => {
    const links = load();
    const seen: unknown[] = [];
    links.onInvitationLink((s) => seen.push(s));
    links.handleIncomingUrl(`${ROOT}/invitatie#${TOKEN}`);
    expect(seen).toEqual([{ token: TOKEN }]);
    expect(mockAcceptSignInLink).not.toHaveBeenCalled();
  });

  it('hands on a malformed token as an empty one, so the screen says it is invalid', () => {
    const links = load();
    const seen: unknown[] = [];
    links.onInvitationLink((s) => seen.push(s));
    links.handleIncomingUrl(`${ROOT}/invitatie#not a token`);
    expect(seen).toEqual([{ token: '' }]);
  });

  it('ignores another host, another path, a missing fragment, and every link when the build has no web address', () => {
    const links = load();
    const seen: unknown[] = [];
    links.onInvitationLink((s) => seen.push(s));
    for (const url of [
      `https://other.test/REPS/invitatie#${TOKEN}`,
      `${ROOT}/autentificare#${TOKEN}`,
      `${ROOT}/invitatie`,
      `${ROOT}/invitatie?x=1#${TOKEN}`,
      `http://example.test/REPS/invitatie#${TOKEN}`,
    ]) {
      links.handleIncomingUrl(url);
    }
    expect(seen).toEqual([]);
    const none = load(null);
    none.onInvitationLink((s) => seen.push(s));
    none.handleIncomingUrl(`${ROOT}/invitatie#${TOKEN}`);
    expect(seen).toEqual([]);
  });

  it('delivers an early link to the first listener, and the launch link also clears the initial URL', () => {
    const links = load();
    links.handleLaunchUrl(`${ROOT}/invitatie#${TOKEN}`);
    expect(mockClearInitialURL).toHaveBeenCalledTimes(1);
    const listener = jest.fn();
    links.onInvitationLink(listener);
    expect(listener).toHaveBeenCalledWith({ token: TOKEN });
    links.handleLaunchUrl(null);
    links.handleLaunchUrl('reps://#access_token=a&refresh_token=b');
    links.handleLaunchUrl(`${ROOT}/journal`);
    expect(mockClearInitialURL).toHaveBeenCalledTimes(1);
  });

  it('stops delivering to a listener that was removed', () => {
    const links = load();
    const listener = jest.fn();
    links.onInvitationLink(listener)();
    links.handleIncomingUrl(`${ROOT}/invitatie#${TOKEN}`);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('the url listener', () => {
  it('is registered once, routes events to the handlers, and is removed on cleanup', async () => {
    const links = load();
    const stop = links.startLinkListener();
    links.startLinkListener();
    expect(mockAddEventListener).toHaveBeenCalledTimes(1);
    const handler = mockAddEventListener.mock.calls[0]?.[1];
    const listener = jest.fn();
    links.onInvitationLink(listener);
    handler?.({ url: `${ROOT}/invitatie#${TOKEN}` });
    expect(listener).toHaveBeenCalledWith({ token: TOKEN });
    stop();
    expect(mockRemove).toHaveBeenCalledTimes(1);
    stop();
    expect(mockRemove).toHaveBeenCalledTimes(1);
    links.startLinkListener();
    expect(mockAddEventListener).toHaveBeenCalledTimes(2);
  });
});
