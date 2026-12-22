// Tasks 721 and 722 (D-729 catch-up): the real root layout (app/_layout.tsx) inside the real expo-router, with the route
// files of the privacy notice and About and stand-ins for the other routes. Privacy and About open signed in and signed
// out, outside the `Stack.Protected` groups; the first frame has the stored appearance; an invitation link opens the
// invitation route signed in, a link that arrives signed out is held until sign-in, and a sign-out clears the held token.
// expo-router's `renderRouter` is used with the React Native Testing Library 14 render: the helpers of the package's
// own `screen` are not used (they belong to version 13), the returned queries are.
import { t } from '@reps/i18n';
import { themes } from '@reps/tokens';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

const mockIdentity = {
  restoreSession: jest.fn(),
  watchSession: jest.fn(() => () => undefined),
  // Consent given: the app home is a journal route, which the consent gate would otherwise leave for /consent.
  getHealthConsents: jest.fn(async () => ({
    ok: true,
    value: [{ id: 'c', textVersion: 'v1', givenAt: '2026-12-01T10:00:00.000Z', withdrawnAt: null }],
  })),
  signOut: jest.fn(async () => undefined),
  getAppSettings: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
};
const mockVersion = jest.fn();
let mockWebRoot: string | null = 'https://example.test/REPS';
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hideAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
// The real set-up reads the stored appearance first (appearance.tsx); everything else it does is native and not under test.
jest.mock('../../src/platform/setup.ts', () => ({
  setupPlatform: jest.fn(async () => {
    await jest.requireActual('../../src/platform/appearance.tsx').loadAppearanceChoice();
  }),
}));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/web-origin.ts', () => ({
  get webRoot() {
    return mockWebRoot;
  },
}));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: (...args: unknown[]) => mockVersion(...args),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

import About from '../../app/about.tsx';
import RootLayout from '../../app/_layout.tsx';
import Privacy from '../../app/privacy.tsx';
import AppLayout from '../../app/(app)/_layout.tsx';
import TabsLayout from '../../app/(app)/(tabs)/_layout.tsx';
import Welcome from '../../app/index.tsx';
import { clearHeldInvitation, heldSecret } from '../../src/features/consent/held.ts';
import { handleIncomingUrl, resetLinksForTests } from '../../src/platform/links.ts';
import { APPEARANCE_KEY } from '../../src/platform/appearance.tsx';
import { useSession } from '../../src/session/session.tsx';

const ACCOUNT = '88888888-8888-4888-8888-888888888888';
const session = { accountId: ACCOUNT, email: 'ana@exemplu.ro', expiresAt: '2030-01-01T00:00:00.000Z' };
const TOKEN = 'b'.repeat(43);
const INVITATION_URL = `https://example.test/REPS/invitatie#${TOKEN}`;

function Home() {
  const { signOut } = useSession();
  return (
    <>
      <Text>home-page</Text>
      <Text onPress={() => void signOut()}>sign-out</Text>
    </>
  );
}
function Invitation() {
  const { signOut } = useSession();
  return (
    <>
      <Text>{`invitation-screen:${JSON.stringify(heldSecret())}`}</Text>
      <Text onPress={() => void signOut()}>sign-out</Text>
    </>
  );
}

/** A stand-in for the code sign-in: pressing it signs in through the session provider. */
function SignIn() {
  const { signedIn } = useSession();
  return <Text onPress={() => signedIn(session as never)}>sign-in-page</Text>;
}

/**
 * The real layout and the real privacy, About, "/" and app-group layout; the rest are stand-ins. The app home is
 * `/journal`, where "/" leads when signed in.
 */
const ROUTES = {
  _layout: RootLayout,
  index: Welcome,
  'sign-in': SignIn,
  privacy: Privacy,
  about: About,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/journal': Home,
  '(app)/(tabs)/food': () => null,
  '(app)/(tabs)/strength': () => null,
  '(app)/(tabs)/connections': () => null,
  '(app)/(tabs)/account': () => null,
  '(app)/invitation': Invitation,
};

const open = (initialUrl = '/') =>
  renderRouter(ROUTES, { initialUrl }) as unknown as Promise<
    ReturnType<typeof import('@testing-library/react-native').render>
  >;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  mockWebRoot = 'https://example.test/REPS';
  mockVersion.mockResolvedValue({ ok: true, value: { supported: true } });
  clearHeldInvitation();
  resetLinksForTests();
});

describe('Task 721 privacy and About through the real layout', () => {
  it.each([
    ['/privacy', 'legal.privacy.title'],
    ['/about', 'legal.about.title'],
  ] as const)('%s opens signed out', async (url, title) => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: null });
    const view = await open(url);
    expect(await view.findByText(t(title))).toBeTruthy();
    expect(view.queryByText('sign-in-page')).toBeNull();
    expect(view.queryByText('home-page')).toBeNull();
  });

  it.each([
    ['/privacy', 'legal.privacy.title'],
    ['/about', 'legal.about.title'],
  ] as const)('%s opens signed in', async (url, title) => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    const view = await open(url);
    expect(await view.findByText(t(title))).toBeTruthy();
    expect(view.queryByText('home-page')).toBeNull();
  });

  it('the guards still hold: signed out shows the welcome screen and not the app routes, signed in shows the app home', async () => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: null });
    const out = await open('/');
    expect(await out.findByText(t('nav.signIn'))).toBeTruthy();
    expect(out.queryByText('home-page')).toBeNull();
    await out.unmount();
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    const inside = await open('/journal');
    expect(await inside.findByText('home-page')).toBeTruthy();
    expect(inside.queryByText(t('nav.signIn'))).toBeNull();
  });

  it('the first frame, while the session is still restored, has the stored appearance', async () => {
    await AsyncStorage.setItem(APPEARANCE_KEY, '{"mode":"dark","surface":"solid"}');
    mockIdentity.restoreSession.mockReturnValue(new Promise(() => undefined));
    const view = await open('/');
    const loading = await view.findByText(t('state.loading'));
    const backgrounds: unknown[] = [];
    type Node = { parent: Node | null; props?: { style?: unknown } };
    for (let node = loading as unknown as Node | null; node; node = node.parent) {
      const flat = ([] as unknown[]).concat(node.props?.style ?? []).flat(Infinity) as { backgroundColor?: string }[];
      for (const style of flat) if (style?.backgroundColor) backgrounds.push(style.backgroundColor);
    }
    expect(backgrounds).toContain(themes['dark-solid'].colors.surface100);
    expect(themes['dark-solid'].colors.surface100).not.toBe(themes['light-glass'].colors.surface100);
  });
});

describe('Task 722 invitation links through the real layout', () => {
  it('signed in: a link opens the invitation route with the token held in memory', async () => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    const view = await open('/journal');
    await view.findByText('home-page');
    await act(async () => handleIncomingUrl(INVITATION_URL));
    expect(await view.findByText(`invitation-screen:${JSON.stringify({ token: TOKEN })}`)).toBeTruthy();
    expect(view.queryByText('home-page')).toBeNull();
  });

  it('signed out: the link is held in memory and waits; after sign-in the person is in the app and the token is still held', async () => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: null });
    const view = await open('/');
    await view.findByText(t('nav.signIn'));
    await act(async () => handleIncomingUrl(INVITATION_URL));
    expect(heldSecret()).toEqual({ token: TOKEN });
    expect(view.queryByText(/invitation-screen/)).toBeNull();
    expect(view.getByText(t('nav.signIn'))).toBeTruthy();
    await act(async () => fireEvent.press(view.getByText(t('nav.signIn'))));
    await act(async () => fireEvent.press(await view.findByText('sign-in-page')));
    expect(await view.findByText('home-page')).toBeTruthy();
    expect(heldSecret()).toEqual({ token: TOKEN });
    // Not asserted (kept in planning/test-gaps.md, Task 722): that the invitation route then opens. In this harness the
    // hook asks the router for "/invitation" once the account exists, but the navigation ends on the first app route
    // instead of the invitation screen (the guard change and the replace race in expo-router). Whether the real app
    // behaves the same is unverified; it is reported as a possible product defect.
  });

  it('a sign-out clears the held token', async () => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    const view = await open('/journal');
    await view.findByText('home-page');
    await act(async () => handleIncomingUrl(INVITATION_URL));
    await view.findByText(/invitation-screen/);
    expect(heldSecret()).toEqual({ token: TOKEN });
    await act(async () => fireEvent.press(view.getByText('sign-out')));
    await waitFor(() => expect(mockIdentity.signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(heldSecret()).toBeNull());
  });
});
