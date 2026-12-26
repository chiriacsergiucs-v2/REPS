// Test catch-up (planning/test-gaps.md) through the real root and app layouts in the real expo-router: the consent gate
// (Tasks 896-901), "/" signed in (W4 L-6), a reps:// link carrying tokens (L-7) and an unauthenticated answer (W4 session
// ended). Screens other than sign-in and the consent step are
// stand-ins.
import { t } from '@reps/i18n';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';
import { Text } from 'react-native';

const mockIdentity: Record<string, jest.Mock> = {};
const mockPreview = jest.fn();
jest.mock('@reps/domain-consent', () => ({
  ...jest.requireActual('@reps/domain-consent'),
  consentData: { previewInvitation: (...args: unknown[]) => mockPreview(...args) },
}));
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hideAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null, useVerticalBarEdgeIOS: () => null }));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('../../src/platform/setup.ts', () => ({ setupPlatform: jest.fn(async () => undefined) }));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/web-origin.ts', () => ({ webRoot: 'https://example.test/REPS' }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => mockIdentity[name] }),
}));

import RootLayout from '../../app/_layout.tsx';
import AppLayout from '../../app/(app)/_layout.tsx';
import TabsLayout from '../../app/(app)/(tabs)/_layout.tsx';
import Welcome from '../../app/index.tsx';
import { clearHeldInvitation, heldSecret } from '../../src/features/consent/held.ts';
import { InvitationScreen } from '../../src/features/consent/InvitationScreen.tsx';
import { loadedDays } from '../../src/features/food/loaded-days.ts';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { strengthRoutes } from '../../src/features/routes.ts';
import { useLoad } from '../../src/features/useLoad.ts';
import { handleIncomingUrl, handleLaunchUrl, resetLinksForTests } from '../../src/platform/links.ts';
import { useSession } from '../../src/session/session.tsx';

const ACCOUNT = '88888888-8888-4888-8888-888888888888';
const session = { accountId: ACCOUNT, email: 'ana@exemplu.ro', expiresAt: '2030-01-01T00:00:00.000Z' };
const consent = (withdrawnAt: string | null) => ({
  id: 'c',
  textVersion: 'v1',
  givenAt: '2026-12-01T10:00:00.000Z',
  withdrawnAt,
});
const ok = (value: unknown) => ({ ok: true, value });

let expireOnFocus = false;
const unauthenticated = async () => ({ ok: false as const, error: { kind: 'unauthenticated' as const } });
function Journal() {
  const { account } = useSession();
  useLoad<string, { kind: string }>(unauthenticated, {
    key: expireOnFocus ? 'k' : null,
    onUnauthenticated: strengthRoutes.signIn,
  });
  return <Text>{`journal-page ${account?.email}`}</Text>;
}
const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };
function SharePage() {
  const { date } = useLocalSearchParams<{ date: string }>();
  return <Text>{`share-page ${date}`}</Text>;
}
function SignInByCode() {
  const { signedIn } = useSession();
  return (
    <>
      <SignInScreen />
      <Text onPress={() => signedIn(session as never)}>code-accepted</Text>
    </>
  );
}

const ROUTES = {
  _layout: RootLayout,
  index: Welcome,
  'sign-in': SignInByCode,
  privacy: () => null,
  about: () => null,
  '(app)/_layout': AppLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/journal': Journal,
  '(app)/(tabs)/food': page('food-page'),
  '(app)/(tabs)/strength': page('strength-page'),
  '(app)/(tabs)/connections': page('connections-page'),
  '(app)/(tabs)/account': page('account-page'),
  '(app)/invitation': page('invitation-page'),
  '(app)/consent': ConsentStepScreen,
  '(app)/food/share': SharePage,
  '(app)/export': page('export-page'),
  '(app)/settings/notifications': page('notifications-page'),
  '(app)/clients/index': page('clients-page'),
  '(app)/weekly': page('weekly-page'),
  '(app)/(tabs)/progress': page('progress-page'),
};
type View = ReturnType<typeof import('@testing-library/react-native').render>;
const open = (initialUrl: string, routes: Parameters<typeof renderRouter>[0] = ROUTES) =>
  renderRouter(routes, { initialUrl }) as unknown as Promise<Awaited<View>>;

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  expireOnFocus = false;
  clearHeldInvitation();
  resetLinksForTests();
  Object.assign(mockIdentity, {
    restoreSession: jest.fn(async () => ok(session)),
    watchSession: jest.fn(() => () => undefined),
    getHealthConsents: jest.fn(async () => ok([consent(null)])),
    getAppSettings: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
    giveHealthConsent: jest.fn(async () => ok(consent(null))),
    signOut: jest.fn(async () => ok(undefined)),
    requestSignInCode: jest.fn(),
    verifySignInCode: jest.fn(),
  });
});

describe('the consent gate', () => {
  const none = () => mockIdentity.getHealthConsents?.mockResolvedValue(ok([]));

  it('opens the consent step on a journal route, and agreeing opens the route it came from', async () => {
    // None at sign-in; the read after agreeing answers the default given record.
    mockIdentity.getHealthConsents?.mockResolvedValueOnce(ok([]));
    const view = await open('/weekly');
    expect(await view.findByText(t('consent.title'))).toBeTruthy();
    expect(view.queryByText('weekly-page')).toBeNull();
    await act(async () => fireEvent.press(view.getByRole('button', { name: t('consent.agree') })));
    expect(await view.findByText('weekly-page')).toBeTruthy();
    expect(mockIdentity.giveHealthConsent).toHaveBeenCalledTimes(1);
  });

  it('opens the consent step instead of the share picture, with the day kept (Task 909)', async () => {
    mockIdentity.getHealthConsents?.mockResolvedValueOnce(ok([]));
    const view = await open('/food/share?date=2026-12-10');
    expect(await view.findByText(t('consent.title'))).toBeTruthy();
    expect(view.queryByText(/share-page/)).toBeNull();
    await act(async () => fireEvent.press(view.getByRole('button', { name: t('consent.agree') })));
    expect(await view.findByText('share-page 2026-12-10')).toBeTruthy();
  });

  it('gates Progres: it shows journal data (T14)', async () => {
    none();
    const view = await open('/progress');
    expect(await view.findByText(t('consent.title'))).toBeTruthy();
    expect(view.queryByText('progress-page')).toBeNull();
  });

  it('"Nu acum" opens the account and gives nothing', async () => {
    none();
    const view = await open('/journal');
    await view.findByText(t('consent.title'));
    await act(async () => fireEvent.press(view.getByRole('button', { name: t('consent.notNow') })));
    expect(await view.findByText('account-page')).toBeTruthy();
    expect(mockIdentity.giveHealthConsent).not.toHaveBeenCalled();
  });

  it.each([
    ['/account', 'account-page'],
    ['/export', 'export-page'],
    ['/settings/notifications', 'notifications-page'],
    ['/clients', 'clients-page'],
  ])('leaves %s open without consent', async (url, name) => {
    none();
    const view = await open(url);
    expect(await view.findByText(name)).toBeTruthy();
    expect(view.queryByText(t('consent.title'))).toBeNull();
  });

  it('opens the consent step instead of a journal route after a withdrawal', async () => {
    mockIdentity.getHealthConsents?.mockResolvedValue(ok([consent('2026-12-02T10:00:00.000Z')]));
    const view = await open('/journal');
    expect(await view.findByText(t('consent.title'))).toBeTruthy();
    expect(view.queryByText(/journal-page/)).toBeNull();
  });

  it('holds the journal screen unmounted while the record loads', async () => {
    mockIdentity.getHealthConsents?.mockReturnValue(new Promise(() => undefined));
    const view = await open('/journal');
    expect(await view.findByText(t('state.loading'))).toBeTruthy();
    expect(view.queryByText(/journal-page/)).toBeNull();
  });

  it('reads consent again on a move to a journal route: a withdrawal made elsewhere opens the step', async () => {
    const view = await open('/account');
    await view.findByText('account-page');
    loadedDays.set('loaded-before', {} as never);
    const before = mockIdentity.getHealthConsents?.mock.calls.length ?? 0;
    mockIdentity.getHealthConsents?.mockResolvedValue(ok([consent('2026-12-02T10:00:00.000Z')]));
    await act(async () => router.push('/journal'));
    expect(await view.findByText(t('consent.title'))).toBeTruthy();
    expect(view.queryByText(/journal-page/)).toBeNull();
    expect(mockIdentity.getHealthConsents?.mock.calls.length).toBeGreaterThan(before);
    expect(loadedDays.size).toBe(0);
  });

  it('does not gate when the record cannot be read', async () => {
    mockIdentity.getHealthConsents?.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    const view = await open('/journal');
    expect(await view.findByText(/journal-page/)).toBeTruthy();
    expect(view.queryByText(t('consent.title'))).toBeNull();
  });
});

describe('"/" signed in', () => {
  it('opens the journal on a cold start, not the welcome or an unmatched screen', async () => {
    const view = await open('/');
    expect(await view.findByText(`journal-page ${session.email}`)).toBeTruthy();
    expect(view.queryByText(t('nav.signIn'))).toBeNull();
  });
});

describe('the invitation landing after sign-in (Task 722)', () => {
  const link = 'https://example.test/REPS/invitatie#' + 'b'.repeat(43);
  const signIn = async (view: Awaited<View>) => {
    await act(async () => fireEvent.press(view.getByText(t('nav.signIn'))));
    await act(async () => fireEvent.press(await view.findByText('code-accepted')));
  };

  it.each(['invitation_expired', 'invitation_invalid'])(
    'after the screen opened once, "/" leads to the journal (%s does not loop)',
    async (kind) => {
      mockIdentity.restoreSession?.mockResolvedValue(ok(null));
      mockPreview.mockResolvedValue({ ok: false, error: { kind } });
      const view = await open('/', { ...ROUTES, '(app)/invitation': InvitationScreen });
      await view.findByText(t('nav.signIn'));
      await act(async () => handleIncomingUrl(link));
      await signIn(view);
      const message = t(kind === 'invitation_expired' ? 'inv.expired' : 'inv.noLongerValid');
      expect(await view.findByText(message)).toBeTruthy();
      await act(async () => router.replace('/'));
      expect(await view.findByText(`journal-page ${session.email}`)).toBeTruthy();
      expect(view.queryByText(message)).toBeNull();
    },
  );

  it('a sign-in with no held invitation lands on the journal', async () => {
    mockIdentity.restoreSession?.mockResolvedValue(ok(null));
    const view = await open('/');
    await view.findByText(t('nav.signIn'));
    await signIn(view);
    expect(await view.findByText(`journal-page ${session.email}`)).toBeTruthy();
    expect(view.queryByText('invitation-page')).toBeNull();
  });
});

describe('a reps:// link carrying tokens', () => {
  it('signs nobody in, whether it opens the app or arrives while it runs', async () => {
    mockIdentity.restoreSession?.mockResolvedValue(ok(null));
    const view = await open('/');
    await view.findByText(t('nav.signIn'));
    const url = 'reps://sign-in#access_token=aaa&refresh_token=bbb&type=magiclink';
    await act(async () => {
      handleLaunchUrl(url);
      handleIncomingUrl(url);
    });
    expect(view.getByText(t('nav.signIn'))).toBeTruthy();
    expect(view.queryByText(/journal-page/)).toBeNull();
    expect(heldSecret()).toBeNull();
    expect(mockIdentity.verifySignInCode).not.toHaveBeenCalled();
    expect(mockIdentity.restoreSession).toHaveBeenCalledTimes(1);
  });
});

describe('a session the server no longer accepts', () => {
  it('opens sign-in with the expired notice and leaves no account data on screen', async () => {
    expireOnFocus = true;
    const view = await open('/journal');
    expect(await view.findByText(t('auth.expired'))).toBeTruthy();
    expect(view.queryByText(/journal-page/)).toBeNull();
    expect(view.queryByText(new RegExp(session.email))).toBeNull();
    await waitFor(() => expect(mockIdentity.signOut).toHaveBeenCalledTimes(1));
  });
});
