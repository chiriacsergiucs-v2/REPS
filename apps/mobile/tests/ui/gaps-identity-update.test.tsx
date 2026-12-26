// Audit batch B005, phone half (P5-08, P5-75): the update-required screen speaks of updating the app, not of reloading,
// and the loading state of the session restore is announced.
import { t } from '@reps/i18n';
import { ThemeProvider } from '@reps/ui-native';
import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockIdentity = {
  restoreSession: jest.fn(),
  watchSession: jest.fn(() => () => undefined),
  signOut: jest.fn(async () => undefined),
  getAppSettings: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
};
const mockVersion = jest.fn();
jest.mock('expo-router', () => {
  const React = jest.requireActual('react');
  const Stack = ({ children }: { children?: ReactNode }) => <>{children}</>;
  Stack.Protected = ({ children }: { children?: ReactNode }) => <>{children}</>;
  Stack.Screen = () => null;
  return {
    Stack,
    router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
  };
});
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hideAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null, useVerticalBarEdgeIOS: () => null }));
jest.mock('expo-blur', () => ({ BlurView: () => null }));
jest.mock('../../src/platform/setup.ts', () => ({ setupPlatform: jest.fn(async () => undefined) }));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock('../../src/platform/commands.ts', () => ({
  resendPendingCommands: jest.fn(async () => ({ ok: true, value: { answers: [] } })),
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: (...args: unknown[]) => mockVersion(...args),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  ...jest.requireActual('@reps/domain-transfer'),
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
  },
}));
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));

import RootLayout from '../../app/_layout.tsx';

const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const open = () =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>
        <RootLayout />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => jest.clearAllMocks());

it('announces the loading state while the session is restored', async () => {
  mockIdentity.restoreSession.mockReturnValue(new Promise(() => undefined));
  await open();
  expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  expect(announce.mock.calls.filter(([message]) => message === t('state.loading'))).toHaveLength(1);
});

it('asks to update the app, with no word about reloading, when the build is too old', async () => {
  mockVersion.mockResolvedValue({ ok: true, value: { supported: false } });
  mockIdentity.restoreSession.mockResolvedValue({
    ok: true,
    value: {
      accountId: '88888888-8888-4888-8888-888888888888',
      email: 'ana@exemplu.ro',
      expiresAt: '2030-01-01T00:00:00.000Z',
    },
  });
  await open();
  expect(await screen.findByText(t('update.required.bodyApp'))).toBeTruthy();
  expect(screen.queryByText(t('update.required.body'))).toBeNull();
  expect(screen.queryByText(/reîncarc/i)).toBeNull();
});
