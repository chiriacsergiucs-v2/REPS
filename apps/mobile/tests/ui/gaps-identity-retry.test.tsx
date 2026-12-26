// Audit batch B039 (P1-64, P1-67; B005 P1-38 on the phone) and B026 (P5-56): a failed admin check and an unknown consent
// read offer a retry that reads again; a stale consent text version asks for an app update, not a page reload.
import { t } from '@reps/i18n';
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { fireEvent, screen } from '@testing-library/react-native';
import { consentGiven, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: () => ({}),
    Redirect: () => null,
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));

import { AdminScreen } from '../../src/features/identity/AdminScreen.tsx';
import { ConsentSection } from '../../src/features/identity/ConsentSection.tsx';
import { ConsentStepScreen } from '../../src/features/identity/ConsentStepScreen.tsx';
import { AppearanceProvider } from '../../src/platform/appearance.tsx';

const open = (ui: React.ReactElement, extra: Record<string, unknown>) =>
  renderInSession(ui, fakeIdentity({ restoreSession: async () => ok(session), ...extra }));
const retry = () => screen.findByRole('button', { name: t('action.retry') });

it('admin: a failed check shows retry and no "not found"; retry then shows the settings', async () => {
  const isAdmin = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'offline' }))
    .mockResolvedValue(ok(true));
  const getAppSettings = jest.fn(async () =>
    ok({ defaults: FALLBACK_DEFAULTS, revisions: { default_mode: 1, default_surface: 1, glass_allowed: 1 } }),
  );
  await open(
    <AppearanceProvider>
      <AdminScreen />
    </AppearanceProvider>,
    { isAdmin, getAppSettings },
  );
  const button = await retry();
  expect(screen.queryByText(t('notFound.title'))).toBeNull();
  expect(getAppSettings).not.toHaveBeenCalled();
  await fireEvent.press(button);
  expect(await screen.findByText(t('admin.intro'))).toBeTruthy();
  expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  expect(isAdmin).toHaveBeenCalledTimes(2);
});

it('consent section: a failed read shows retry; retry reads again and offers the withdrawal', async () => {
  const getHealthConsents = jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'offline' }))
    .mockResolvedValue(ok([consentGiven]));
  await open(<ConsentSection />, { getHealthConsents });
  const button = await retry();
  expect(screen.queryByText(t('account.consent.none'))).toBeNull();
  expect(screen.queryByRole('button', { name: t('account.consent.withdraw') })).toBeNull();
  await fireEvent.press(button);
  expect(await screen.findByRole('button', { name: t('account.consent.withdraw') })).toBeTruthy();
  expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  expect(getHealthConsents).toHaveBeenCalledTimes(2);
});

it('consent step: a stale text version asks for an app update', async () => {
  await open(<ConsentStepScreen />, {
    giveHealthConsent: async () => err({ kind: 'invalid', field: 'textVersion', code: 'stale' }),
  });
  await fireEvent.press(await screen.findByRole('button', { name: t('consent.agree') }));
  expect(await screen.findByText(t('consent.staleApp'))).toBeTruthy();
  expect(screen.queryByText(t('consent.stale'))).toBeNull();
});
