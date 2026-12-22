// Task 722: links that reach the running app. An invitation link of the build's web address hands its token on; every
// other link is ignored.

type UrlListener = (event: { url: string }) => void;
const mockRemove = jest.fn();
const mockAddEventListener = jest.fn<{ remove: jest.Mock }, [string, UrlListener]>(() => ({ remove: mockRemove }));
const mockClearInitialURL = jest.fn();

jest.mock('expo-linking', () => ({
  addEventListener: (name: string, listener: UrlListener) => mockAddEventListener(name, listener),
  clearInitialURL: () => mockClearInitialURL(),
}));

const ROOT = 'https://example.test/REPS';
const TOKEN = 'a'.repeat(43);
const saved = process.env.EXPO_PUBLIC_WEB_ORIGIN;

function load(root: string | null = ROOT) {
  if (root === null) Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
  else process.env.EXPO_PUBLIC_WEB_ORIGIN = root;
  jest.resetModules();
  return jest.requireActual<typeof import('../../src/platform/links.ts')>('../../src/platform/links.ts');
}
afterEach(() => {
  if (saved === undefined) Reflect.deleteProperty(process.env, 'EXPO_PUBLIC_WEB_ORIGIN');
  else process.env.EXPO_PUBLIC_WEB_ORIGIN = saved;
});
beforeEach(() => jest.clearAllMocks());

describe('invitation link (Task 722)', () => {
  it('hands on the token of <web root>/invitatie#token', () => {
    const links = load();
    const seen: unknown[] = [];
    links.onInvitationLink((s) => seen.push(s));
    links.handleIncomingUrl(`${ROOT}/invitatie#${TOKEN}`);
    expect(seen).toEqual([{ token: TOKEN }]);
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
