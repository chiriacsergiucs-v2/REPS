// Test gaps (planning/test-gaps.md, Mobile audit second pass, A2-15): the root and signed-in stacks use a fade when the
// person asked for less motion.
import { ThemeProvider } from '@reps/ui-native';
import { render, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockStackOptions = jest.fn();
jest.mock('expo-router', () => {
  const Stack = ({ screenOptions }: { screenOptions: unknown }) => {
    mockStackOptions(screenOptions);
    return null;
  };
  Stack.Protected = () => null;
  Stack.Screen = () => null;
  return { Stack, useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }) };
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
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: {
    restoreSession: async () => ({ ok: true, value: null }),
    watchSession: () => () => undefined,
  },
}));
// The signed-in layout's gate and consent read are not under test.
jest.mock('../../src/features/identity/ConsentGate.tsx', () => ({
  ConsentGate: ({ children }: { children: ReactNode }) => children,
  consentScreenLayout: undefined,
}));
jest.mock('../../src/features/RefusedSaves.tsx', () => ({
  RefusedSaves: ({ children }: { children: ReactNode }) => children,
}));
jest.mock('../../src/session/session.tsx', () => ({
  ...jest.requireActual('../../src/session/session.tsx'),
  useSession: () => ({ account: null }),
}));
jest.mock('../../src/session/health-consent.tsx', () => ({
  HealthConsentProvider: ({ children }: { children: ReactNode }) => children,
  // The setup wizard's gate sits in the layout and stays closed.
  useHealthConsent: () => ({ view: { status: 'loading' } }),
}));

import RootLayout from '../../app/_layout.tsx';
import AppLayout from '../../app/(app)/_layout.tsx';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const inTheme = (ui: ReactNode) =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );

beforeEach(() => jest.clearAllMocks());

describe.each([
  ['root stack', () => <RootLayout />],
  ['signed-in stack', () => <AppLayout />],
])('%s', (_name, layout) => {
  it.each([
    [true, 'fade'],
    [false, 'default'],
  ])('with Reduce Motion %s animates with %s', async (reduce, animation) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduce);
    await inTheme(layout());
    await waitFor(() => expect(mockStackOptions).toHaveBeenLastCalledWith(expect.objectContaining({ animation })));
  });
});
