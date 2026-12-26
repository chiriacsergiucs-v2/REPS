// Task 715 part C (D-729 catch-up for Tasks 705, 709, 741 and 746): the route files that wire a screen to its route
// parameters, and the root layout's states (restoring, update required, signed-out and signed-in stacks).
import { t } from '@reps/i18n';
import { ThemeProvider } from '@reps/ui-native';
import { render as baseRender, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { ReactNode } from 'react';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
/** A route inside the safe area and the theme, as expo-router and the root layout give it. */
const render = (ui: ReactNode) =>
  baseRender(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
let mockParams: Record<string, string | undefined> = {};
const mockIdentity = {
  restoreSession: jest.fn(),
  watchSession: jest.fn(() => () => undefined),
  getHealthConsents: jest.fn(async () => ({ ok: true, value: [] })),
  signOut: jest.fn(async () => undefined),
  getAppSettings: jest.fn(async () => ({ ok: false, error: { kind: 'offline' } })),
};
const mockVersion = jest.fn();
jest.mock('expo-router', () => {
  const { Text: T } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  const Stack = ({ children }: { children?: ReactNode }) => <>{children}</>;
  Stack.Protected = ({ guard, children }: { guard: boolean; children?: ReactNode }) => (guard ? <>{children}</> : null);
  Stack.Screen = ({ name }: { name: string }) => <T>{`screen:${name}`}</T>;
  return {
    Stack,
    router: { push: jest.fn(), replace: jest.fn(), navigate: jest.fn(), back: jest.fn(), canGoBack: () => true },
    useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
    useLocalSearchParams: () => mockParams,
    useFocusEffect: (effect: () => void) => React.useEffect(effect, [effect]),
    Redirect: () => null,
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
jest.mock('@reps/domain-identity', () => ({
  ...jest.requireActual('@reps/domain-identity'),
  identityData: new Proxy({}, { get: (_t, name: string) => (mockIdentity as Record<string, unknown>)[name] }),
}));
jest.mock('../../src/features/strength/SessionScreen.tsx', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    SessionScreen: ({ sessionId, coaching }: { sessionId: string; coaching?: ReactNode }) => (
      <>
        <MockText>{`session:${sessionId}`}</MockText>
        {coaching}
      </>
    ),
  };
});
jest.mock('../../src/features/strength/ExerciseHistoryScreen.tsx', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    ExerciseHistoryScreen: ({ exerciseId }: { exerciseId: string }) => <MockText>{`exercise:${exerciseId}`}</MockText>,
  };
});
jest.mock('../../src/features/coaching/index.ts', () => {
  const { Text: MockText } = jest.requireActual('react-native');
  return {
    AthleteSessionCoaching: ({ sessionId }: { sessionId: string }) => <MockText>{`coaching:${sessionId}`}</MockText>,
    ClientFoodDayScreen: () => <MockText>client-food-screen</MockText>,
  };
});

import SessionRoute from '../../app/(app)/strength/session/[sessionId].tsx';
import ExerciseRoute from '../../app/(app)/strength/exercise/[exerciseId].tsx';
import ClientFoodRoute from '../../app/(app)/clients/[relationshipId]/food.tsx';
import RootLayout from '../../app/_layout.tsx';

const UUID = '88888888-8888-4888-8888-888888888888';

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = {};
});

describe('strength routes', () => {
  it('open the session screen with the parsed id and the athlete coaching mounted below it', async () => {
    mockParams = { sessionId: UUID };
    await render(<SessionRoute />);
    expect(screen.getByText(`session:${UUID}`)).toBeTruthy();
    expect(screen.getByText(`coaching:${UUID}`)).toBeTruthy();
  });
  it('show the not-found screen when the session id is not a uuid', async () => {
    mockParams = { sessionId: 'nu-e-uuid' };
    await render(<SessionRoute />);
    expect(screen.getByText(t('session.missing'))).toBeTruthy();
  });
  it('open the exercise history with the parsed id, or the not-found screen', async () => {
    mockParams = { exerciseId: UUID };
    const view = await render(<ExerciseRoute />);
    expect(screen.getByText(`exercise:${UUID}`)).toBeTruthy();
    await view.unmount();
    mockParams = {};
    await render(<ExerciseRoute />);
    expect(screen.getByText(t('session.missing'))).toBeTruthy();
  });
});

describe('client food route', () => {
  it('is the trainer client food screen', async () => {
    await render(<ClientFoodRoute />);
    expect(screen.getByText('client-food-screen')).toBeTruthy();
  });
});

describe('root layout', () => {
  const session = { accountId: UUID, email: 'ana@exemplu.ro', expiresAt: '2030-01-01T00:00:00.000Z' };
  it('shows the loading state while the device session is restored', async () => {
    mockIdentity.restoreSession.mockReturnValue(new Promise(() => undefined));
    await render(<RootLayout />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the signed-out stack when there is no stored session', async () => {
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: null });
    await render(<RootLayout />);
    expect(await screen.findByText('screen:index')).toBeTruthy();
    expect(screen.getByText('screen:sign-in')).toBeTruthy();
    expect(screen.queryByText('screen:(app)')).toBeNull();
  });
  it('shows the signed-in stack for a restored session', async () => {
    mockVersion.mockResolvedValue({ ok: true, value: { supported: true } });
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    await render(<RootLayout />);
    expect(await screen.findByText('screen:(app)')).toBeTruthy();
    expect(screen.queryByText('screen:sign-in')).toBeNull();
    // Task 721: the admin appearance defaults are read once after sign-in (a failed read changes nothing).
    expect(mockIdentity.getAppSettings).toHaveBeenCalledTimes(1);
  });
  it('shows only the update-required screen when this build is older than the server minimum', async () => {
    mockVersion.mockResolvedValue({ ok: true, value: { supported: false } });
    mockIdentity.restoreSession.mockResolvedValue({ ok: true, value: session });
    await render(<RootLayout />);
    expect(await screen.findByText(t('update.required.title'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('screen:(app)')).toBeNull());
  });
});
