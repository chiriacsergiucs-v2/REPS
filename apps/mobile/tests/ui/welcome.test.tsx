// Task 715 part B (D-729 catch-up for Task 705): the signed-out welcome route.
import { ThemeProvider } from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const mockPush = jest.fn();
let mockOnline = true;
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../../src/platform/network.ts', () => ({ useOnline: () => mockOnline }));
jest.mock('../../src/session/session.tsx', () => ({ useSession: () => ({ account: null }) }));

import Welcome from '../../app/index.tsx';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const open = () =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider>
        <Welcome />
      </ThemeProvider>
    </SafeAreaProvider>,
  );

describe('welcome route', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockOnline = true;
  });
  it('shows the logo, what the app is and one way in that opens /sign-in', async () => {
    await open();
    expect(screen.getByRole('header', { name: 'Reps' })).toBeTruthy();
    expect(screen.getByText(/^Reps este jurnalul tău/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Intră în cont' }));
    expect(mockPush).toHaveBeenCalledWith('/sign-in');
  });
  it('shows the offline banner only while offline', async () => {
    const message = 'Fără conexiune — se afișează ultimele date încărcate';
    await open();
    expect(screen.queryByText(message)).toBeNull();
    mockOnline = false;
    screen.unmount();
    await open();
    expect(screen.getByText(message)).toBeTruthy();
  });
});
