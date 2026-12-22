// Test catch-up (planning/test-gaps.md): Task 901 (admin screen and row), Tasks 896-901 (admin row re-read on focus, the
// F-126 account row and /activities gate), Task 799 (named-controller consent line), W4 L-74 (withdraw toast), W4 L-1,
// L-16, L-17 (import records at restore, kept result shown after restart, version checked before resend).
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { sentImportFor, clearImportSession } from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { refocus } from './catchup-app-focus.ts';
import { ACCOUNT_ID, consentGiven, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

let mockF126 = true;
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true }),
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
  Redirect: ({ href }: { href: string }) => {
    const { Text: Line } = jest.requireActual('react-native');
    return <Line>{`redirect:${href}`}</Line>;
  },
  useFocusEffect: (effect: () => undefined) => jest.requireActual('./catchup-app-focus.ts').useFocusEffect(effect),
}));
jest.mock('../../src/features/feature-constants.ts', () => {
  // A getter defined on the copy: a spread would read the value once, when the module is built.
  const copy = { ...jest.requireActual('../../src/features/feature-constants.ts') };
  Object.defineProperty(copy, 'FEATURE_F_126', { get: () => mockF126 });
  return copy;
});
jest.mock('../../src/features/transfer/index.ts', () => ({ ActivitySourceScreen: () => null }));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
const mockVersion = jest.fn();
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: (...args: unknown[]) => mockVersion(...args),
}));
jest.mock('../../src/platform/features.ts', () => ({ newOperationId: () => '22222222-2222-4222-8222-222222222222' }));
const mockResend = jest.fn();
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: (...a: unknown[]) => mockResend(...a) }));
const mockTransfer = {
  purgeImportRecordsExcept: jest.fn(async () => undefined),
  readSentImport: jest.fn(),
  discardImportDraft: jest.fn(async () => undefined),
  discardSentImport: jest.fn(async () => undefined),
};
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: new Proxy({}, { get: (_t, name: string) => (mockTransfer as Record<string, unknown>)[name] }),
}));
let mockControllerName: string | undefined;
jest.mock('../../src/platform/controller.ts', () => {
  const { parseControllerIdentity } = jest.requireActual('@reps/shared/controller');
  return {
    get controller() {
      return parseControllerIdentity({ name: mockControllerName });
    },
  };
});

import ActivitiesRoute from '../../app/(app)/activities.tsx';
import { AccountScreen } from '../../src/features/identity/AccountScreen.tsx';
import { AdminScreen } from '../../src/features/identity/AdminScreen.tsx';
import { ConsentSection } from '../../src/features/identity/ConsentSection.tsx';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { AppearanceProvider, useAppearance } from '../../src/platform/appearance.tsx';

const signedIn = (extra: Record<string, unknown> = {}) =>
  fakeIdentity({ restoreSession: async () => ok(session), ...extra });
const open = (ui: React.ReactElement, extra = {}) => renderInSession(ui, signedIn(extra));
const button = (name: string) => screen.getByRole('button', { name });

beforeEach(() => {
  jest.clearAllMocks();
  clearImportSession();
  mockF126 = true;
  mockControllerName = undefined;
  mockVersion.mockResolvedValue({ ok: true, value: { supported: true } });
  mockResend.mockResolvedValue(undefined);
  mockTransfer.readSentImport.mockResolvedValue(ok(null));
});

const settings = (over: Record<string, unknown> = {}) => ({
  defaults: { ...FALLBACK_DEFAULTS, ...over },
  revisions: { default_mode: 4, default_surface: 7, glass_allowed: 2 },
});

describe('admin screen', () => {
  function Applied() {
    return <Text>{`defaults:${useAppearance().defaults.mode}`}</Text>;
  }
  const admin = (extra: Record<string, unknown>) =>
    open(
      <AppearanceProvider>
        <AdminScreen />
        <Applied />
      </AppearanceProvider>,
      { isAdmin: async () => ok(true), ...extra },
    );
  const dark = () => screen.getByRole('radio', { name: t('appearance.mode.dark') });

  it('says "not found" to a non-admin and reads no settings', async () => {
    const getAppSettings = jest.fn();
    await open(<AdminScreen />, { isAdmin: async () => ok(false), getAppSettings });
    expect(await screen.findByRole('header', { name: t('notFound.title') })).toBeTruthy();
    expect(screen.queryByText(t('admin.intro'))).toBeNull();
    expect(getAppSettings).not.toHaveBeenCalled();
  });

  it('says a cut settings read is too long', async () => {
    await admin({ getAppSettings: async () => err({ kind: 'truncated' }) });
    expect(await screen.findByText(t('state.truncated'))).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
  });

  it('applies the read defaults on this device and sends a change with the read revision', async () => {
    const setAppSetting = jest.fn(async () => ok(undefined));
    const getAppSettings = jest.fn(async () => ok(settings({ mode: 'light' })));
    await admin({ getAppSettings, setAppSetting });
    expect(await screen.findByText('defaults:light')).toBeTruthy();
    await fireEvent.press(dark());
    expect(setAppSetting).toHaveBeenCalledWith(
      { key: 'default_mode', value: 'dark', baseRevision: 4 },
      expect.objectContaining({ accountId: ACCOUNT_ID }),
    );
    expect(await screen.findByText(t('admin.saved'))).toBeTruthy();
    expect(getAppSettings).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['stale_revision', 'admin.stale', 2],
    ['denied', 'admin.denied', 1],
    ['server', 'error.generic', 1],
  ] as const)('shows the message of %s and reads again only for a stale value', async (kind, key, reads) => {
    const getAppSettings = jest.fn(async () => ok(settings()));
    await admin({ getAppSettings, setAppSetting: async () => err({ kind }) });
    await fireEvent.press(await screen.findByRole('radio', { name: t('appearance.mode.dark') }));
    expect(await screen.findByText(t(key))).toBeTruthy();
    expect(getAppSettings).toHaveBeenCalledTimes(reads);
  });
});

describe('admin row on the account screen', () => {
  const account = (isAdmin: jest.Mock) =>
    open(<AccountScreen />, {
      isAdmin,
      getMyProfile: async () => ok({ email: session.email }),
      getHealthConsents: async () => ok([consentGiven]),
    });
  const row = () => screen.queryByRole('button', { name: t('account.admin') });

  it('is absent for a non-admin', async () => {
    const isAdmin = jest.fn(async () => ok(false));
    await account(isAdmin);
    await screen.findByRole('button', { name: t('account.export') });
    await waitFor(() => expect(isAdmin).toHaveBeenCalled());
    expect(row()).toBeNull();
  });

  it('is read again on focus, and a failed read keeps a shown row', async () => {
    const isAdmin = jest.fn().mockResolvedValue(ok(true));
    await account(isAdmin);
    await waitFor(() => expect(row()).toBeTruthy());
    isAdmin.mockResolvedValue(err({ kind: 'offline' }));
    await refocus();
    expect(isAdmin).toHaveBeenCalledTimes(2);
    expect(row()).toBeTruthy();
    isAdmin.mockResolvedValue(ok(false));
    await refocus();
    expect(row()).toBeNull();
  });

  it.each([
    [true, 1],
    [false, 0],
  ])('with F-126 %s shows %d activities row', async (enabled, count) => {
    mockF126 = enabled;
    await account(jest.fn(async () => ok(false)));
    await screen.findByRole('button', { name: t('account.export') });
    expect(screen.queryAllByRole('button', { name: t('activitySource.accountLink') })).toHaveLength(count);
  });

  it('sends /activities to the account when F-126 is off', async () => {
    mockF126 = false;
    await open(<ActivitiesRoute />);
    expect(await screen.findByText('redirect:/account')).toBeTruthy();
  });
});

describe('consent step controller line', () => {
  it('names the firm set in the build', async () => {
    mockControllerName = 'Exemplu Nutriție SRL';
    await open(<ConsentStepScreen />);
    expect(await screen.findByText(t('consent.controllerNamed', { name: 'Exemplu Nutriție SRL' }))).toBeTruthy();
  });
});

describe('withdrawing the consent', () => {
  it('says so afterwards', async () => {
    await open(<ConsentSection />, {
      getHealthConsents: async () => ok([consentGiven]),
      withdrawHealthConsent: async () => ok({ ...consentGiven, withdrawnAt: '2026-12-22T10:00:00.000Z' }),
    });
    await fireEvent.press(await screen.findByRole('button', { name: t('account.consent.withdraw') }));
    expect(screen.queryByText(t('account.consent.withdrawn.toast'))).toBeNull();
    await fireEvent.press(screen.getAllByRole('button', { name: t('account.consent.withdraw') }).at(-1) as never);
    expect(await screen.findByText(t('account.consent.withdrawn.toast'))).toBeTruthy();
    expect(button(t('consent.giveAgain'))).toBeTruthy();
  });
});

describe('session restore and import records', () => {
  const summary = { batchId: 'b', rowCount: 1, importedCount: 1, duplicateCount: 0, sessionIds: ['s'] };

  it("purges every other account's records and shows the kept result again", async () => {
    mockTransfer.readSentImport.mockResolvedValue(ok({ accountId: ACCOUNT_ID, summary }));
    await open(<Text>in</Text>);
    await screen.findByText('in');
    expect(mockTransfer.purgeImportRecordsExcept).toHaveBeenCalledWith(ACCOUNT_ID);
    await waitFor(() => expect(sentImportFor(ACCOUNT_ID)).toEqual(summary));
    expect(mockTransfer.discardSentImport).not.toHaveBeenCalled();
  });

  it('purges every record when nobody is signed in', async () => {
    await renderInSession(<Text>x</Text>, fakeIdentity({ restoreSession: async () => ok(null) }), { gate: false });
    await waitFor(() => expect(mockTransfer.purgeImportRecordsExcept).toHaveBeenCalledWith(null));
    expect(mockTransfer.readSentImport).not.toHaveBeenCalled();
  });

  it('asks the version before it resends, and an unsupported build resends nothing', async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockVersion.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    await open(<Text>in</Text>);
    await screen.findByText('in');
    await waitFor(() => expect(mockVersion).toHaveBeenCalled());
    expect(mockResend).not.toHaveBeenCalled();
    answer({ ok: true, value: { supported: false } });
    await waitFor(() => expect(mockVersion).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(mockResend).not.toHaveBeenCalled();
  });
});
