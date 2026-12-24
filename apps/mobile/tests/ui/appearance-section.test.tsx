// Task 721: the appearance section of the native account screen (mode and surface, per device).
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppearanceSection } from '../../src/features/identity/AppearanceSection.tsx';
import { AppearanceProvider } from '../../src/platform/appearance.tsx';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

describe('appearance section', () => {
  const open = (defaults = FALLBACK_DEFAULTS) =>
    render(
      <SafeAreaProvider initialMetrics={inset}>
        <AppearanceProvider defaults={defaults}>
          <AppearanceSection />
        </AppearanceProvider>
      </SafeAreaProvider>,
    );
  it('shows the defaults (system, glass) and applies a choice at once', async () => {
    await open();
    expect(screen.getByText('Aspect')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Sistem' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('radio', { name: 'Sticlă' }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(screen.getByRole('radio', { name: 'Întunecat' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Solidă' }));
    expect(screen.getByRole('radio', { name: 'Întunecat' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('radio', { name: 'Solidă' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByText('Alegerea rămâne pe acest dispozitiv.')).toBeTruthy();
  });
  it('replaces the surface control with a note when glass is off', async () => {
    await open({ ...FALLBACK_DEFAULTS, glassAllowed: false });
    expect(screen.queryByRole('radio', { name: 'Sticlă' })).toBeNull();
    expect(
      screen.getByText('Suprafața de sticlă este oprită de administrator. Se folosește suprafața solidă.'),
    ).toBeTruthy();
  });
});
