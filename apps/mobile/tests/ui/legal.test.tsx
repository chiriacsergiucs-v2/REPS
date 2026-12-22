// Task 721: the native privacy notice (SCR-058), About (SCR-059), the account/welcome/sign-in
// links to them. Texts are the web's keys, in Romanian.
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppearanceProvider } from '../../src/platform/appearance.tsx';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockCanGoBack = true;
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useRouter: () => ({ back: mockBack, replace: mockReplace, push: mockPush, canGoBack: () => mockCanGoBack }),
    useFocusEffect: (effect: () => (() => void) | undefined) => useEffect(effect, [effect]),
    useLocalSearchParams: () => ({}),
  };
});
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => true }));
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => '22222222-2222-4222-8222-222222222222',
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));

import Welcome from '../../app/index.tsx';
import { AccountScreen } from '../../src/features/identity/AccountScreen.tsx';
import { SignInScreen } from '../../src/features/identity/SignInScreen.tsx';
import { AboutScreen } from '../../src/features/legal/AboutScreen.tsx';
import { PrivacyNoticeScreen } from '../../src/features/legal/PrivacyNoticeScreen.tsx';

const signedOut = fakeIdentity({ restoreSession: async () => ok(null) });
const signedIn = fakeIdentity({ restoreSession: async () => ok(session) });
const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack = true;
});

describe('privacy notice screen', () => {
  it('shows every section with the controller placeholders, signed out', async () => {
    await renderInSession(<PrivacyNoticeScreen />, signedOut, { gate: false });
    expect(screen.getByText('Informare privind confidențialitatea')).toBeTruthy();
    for (const heading of [
      'Cine răspunde de datele tale',
      'Ce date prelucrăm și de ce',
      'Temeiul prelucrării',
      'Cine primește datele',
      'Cât timp păstrăm datele',
      'Drepturile tale',
    ])
      expect(screen.getByText(heading)).toBeTruthy();
    expect(screen.getByText('REPS (provizoriu)')).toBeTruthy();
    expect(screen.getByText('12344567 (provizoriu)')).toBeTruthy();
    expect(screen.getAllByText('în curs de înregistrare')).toHaveLength(1);
    expect(screen.getByText('Adresa de contact va fi publicată aici înainte de lansare.')).toBeTruthy();
  });
  it('goes back, or to the welcome screen when signed out with nowhere to go back to', async () => {
    await renderInSession(<PrivacyNoticeScreen />, signedOut, { gate: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Înapoi' }));
    expect(mockBack).toHaveBeenCalledTimes(1);
    mockCanGoBack = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Înapoi' }));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
  it('goes to the account screen when signed in with nowhere to go back to', async () => {
    mockCanGoBack = false;
    await renderInSession(<PrivacyNoticeScreen />, signedIn, { gate: false });
    await waitFor(() => expect(screen.getByRole('button', { name: 'Înapoi' })).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', { name: 'Înapoi' }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/account'));
  });
});

describe('About screen', () => {
  it('shows the app, the build, the controller without the contact, and opens the privacy notice', async () => {
    await renderInSession(<AboutScreen />, signedOut, { gate: false });
    expect(screen.getByText('Despre Reps')).toBeTruthy();
    expect(screen.getByText('Reps')).toBeTruthy();
    expect(screen.getByText('0 (dev)')).toBeTruthy();
    expect(screen.getByText('REPS (provizoriu)')).toBeTruthy();
    expect(screen.queryByText('Contact')).toBeNull();
    await fireEvent.press(screen.getByText('Informare privind confidențialitatea'));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
  });
});

describe('links to the notice and About', () => {
  it('offers the privacy notice on the welcome and sign-in screens, before an account exists', async () => {
    await render(
      <SafeAreaProvider initialMetrics={inset}>
        <AppearanceProvider>
          <Welcome />
        </AppearanceProvider>
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Informare privind confidențialitatea' }));
    expect(mockPush).toHaveBeenLastCalledWith('/privacy');
    screen.unmount();
    await renderInSession(<SignInScreen />, signedOut, { gate: false });
    await fireEvent.press(screen.getByRole('button', { name: 'Informare privind confidențialitatea' }));
    expect(mockPush).toHaveBeenLastCalledWith('/privacy');
  });
  it('offers the privacy notice and About on the account screen', async () => {
    await renderInSession(<AccountScreen />, signedIn);
    await fireEvent.press(await screen.findByText('Informare privind confidențialitatea'));
    expect(mockPush).toHaveBeenLastCalledWith('/privacy');
    await fireEvent.press(screen.getByText('Despre Reps'));
    expect(mockPush).toHaveBeenLastCalledWith('/about');
  });
});
