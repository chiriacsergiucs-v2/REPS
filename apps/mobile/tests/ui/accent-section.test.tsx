// Task 228 (F-124): the accent colour choice on the native account screen (copy and dots from the UI-173 drawing).
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { themes } from '@reps/tokens';
import { useTheme } from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AccentSection } from '../../src/features/identity/AccentSection.tsx';
import { AppearanceProvider, useAppearance } from '../../src/platform/appearance.tsx';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const Brand = () => {
  const { colors } = useTheme();
  const { choice, setChoice } = useAppearance();
  return (
    <>
      <Text testID="design" onPress={() => setChoice({ ...choice, design: 'quiet-luxury' })} />
      <Text testID="design-glass" onPress={() => setChoice({ ...choice, design: 'liquid-glass' })} />
      <Text testID="brand">{colors.brand}</Text>
      <Text testID="ink">{colors.brandInk}</Text>
    </>
  );
};

describe('accent section', () => {
  const colors = themes['dark-glass'].colors;
  const open = () =>
    render(
      <SafeAreaProvider initialMetrics={inset}>
        <AppearanceProvider defaults={{ ...FALLBACK_DEFAULTS, mode: 'dark' }}>
          <AccentSection />
          <Brand />
        </AppearanceProvider>
      </SafeAreaProvider>,
    );
  const radio = (name: string) => screen.getByRole('radio', { name });
  const brand = () => screen.getByTestId('brand').props.children as string;

  it('offers three 44 dp dots, applies a choice at once and stores nothing', async () => {
    const set = jest.spyOn(AsyncStorage, 'setItem');
    await open();
    expect(screen.getByText('Culoare de accent')).toBeTruthy();
    expect(radio('Verde').props.accessibilityState.selected).toBe(true);
    for (const name of ['Verde', 'Roșu', 'Turcoaz']) {
      expect(StyleSheet.flatten(radio(name).props.style)).toMatchObject({ width: 44, height: 44 });
    }
    expect(brand()).toBe(colors.brand);
    await fireEvent.press(radio('Roșu'));
    expect(radio('Roșu').props.accessibilityState.selected).toBe(true);
    expect(brand()).toBe(colors.accent);
    await fireEvent.press(radio('Turcoaz'));
    expect(brand()).toBe(colors.fresh);
    await fireEvent.press(radio('Verde'));
    expect(brand()).toBe(colors.brand);
    expect(set).not.toHaveBeenCalled();
  });

  it.each([
    ['quiet-luxury', 'design'],
    ['liquid-glass', 'design-glass'],
  ] as const)('light %s: the accents are numbered and a chosen one carries white text', async (_design, pick) => {
    await render(
      <SafeAreaProvider initialMetrics={inset}>
        <AppearanceProvider defaults={{ ...FALLBACK_DEFAULTS, mode: 'light' }}>
          <AccentSection />
          <Brand />
        </AppearanceProvider>
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByTestId(pick));
    const ink = () => screen.getByTestId('ink').props.children as string;
    const own = ink();
    expect(screen.queryByRole('radio', { name: 'Verde' })).toBeNull();
    await fireEvent.press(radio('Accent 2'));
    expect(ink()).toBe('#ffffff');
    await fireEvent.press(radio('Accent 1'));
    expect(ink()).toBe(own);
  });
});
