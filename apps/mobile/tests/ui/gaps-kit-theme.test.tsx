// Tasks 917 and 912 (planning/test-gaps.md): the outline radii of the native theme under each design, and the theme
// (design) picker of the appearance section: applied at once, kept on this device, back at the next launch.
import { t } from '@reps/i18n';
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { themes, type ThemeId } from '@reps/tokens';
import { applyDesign, DESIGN_IDS, type DesignId } from '@reps/tokens/themes';
import { Button, Surface, TextField, ThemeProvider, useTheme } from '@reps/ui-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TestInstance } from 'test-renderer';
import { AppearanceSection } from '../../src/features/identity/AppearanceSection.tsx';
import { APPEARANCE_KEY, AppearanceProvider, loadAppearanceChoice } from '../../src/platform/appearance.tsx';

const flat = (node: TestInstance) =>
  (StyleSheet.flatten(node.props.style as never) ?? {}) as Record<string, unknown>;
const OUTLINE = ['dark-outline', 'light-outline'] as const;

/** The radius of the nearest view at or above the element that has one. */
function radiusOf(element: TestInstance) {
  for (let node: TestInstance | null = element; node; node = node.parent) {
    const radius = flat(node).borderRadius;
    if (radius !== undefined) return radius;
  }
  throw new Error('no radius');
}

const draw = (themeId: ThemeId, design: DesignId) =>
  render(
    <ThemeProvider themeId={themeId} design={design}>
      <Surface>
        <Text>card</Text>
      </Surface>
      <Button label="buton" onPress={jest.fn()} />
      <TextField label="camp" value="" onChangeText={jest.fn()} />
    </ThemeProvider>,
  );

describe('outline radii', () => {
  it.each(OUTLINE.flatMap((themeId) => DESIGN_IDS.map((design) => [themeId, design] as const)))(
    '%s under %s draws cards 16, buttons 8 and inputs 10',
    async (themeId, design) => {
      await draw(themeId, design);
      expect(radiusOf(screen.getByText('card'))).toBe(16);
      expect(radiusOf(screen.getByRole('button', { name: 'buton' }))).toBe(8);
      expect(radiusOf(screen.getByLabelText('camp'))).toBe(10);
    },
  );

  it('a solid theme keeps the pill buttons and takes the design card radius', async () => {
    await draw('dark-solid', 'quiet-luxury');
    expect(radiusOf(screen.getByText('card'))).toBe(9);
    expect(radiusOf(screen.getByRole('button', { name: 'buton' }))).toBe(themes['dark-solid'].radius.pill);
  });
});

describe('theme picker', () => {
  const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
  let shown: ReturnType<typeof useTheme>;
  function Probe() {
    shown = useTheme();
    return null;
  }
  const open = () =>
    render(
      <SafeAreaProvider initialMetrics={inset}>
        <AppearanceProvider defaults={FALLBACK_DEFAULTS}>
          <AppearanceSection />
          <Probe />
        </AppearanceProvider>
      </SafeAreaProvider>,
    );
  const radio = (design: DesignId) => screen.getByRole('radio', { name: t(`appearance.design.${design}`) });
  const colors = (design: DesignId) => applyDesign(themes[shown.id], design).colors;

  beforeEach(async () => {
    await AsyncStorage.clear();
    await loadAppearanceChoice();
  });

  it('starts on Reps and offers the four themes', async () => {
    await open();
    for (const design of DESIGN_IDS) expect(radio(design)).toBeTruthy();
    expect(radio('reps').props.accessibilityState.selected).toBe(true);
  });

  it.each(DESIGN_IDS.filter((design) => design !== 'reps'))(
    '%s applies at once and is back after a relaunch; Reps takes it away',
    async (design) => {
      const first = await open();
      await fireEvent.press(radio(design));
      expect(radio(design).props.accessibilityState.selected).toBe(true);
      expect(shown.colors.brand).toBe(colors(design).brand);
      expect(shown.colors.surface100).toBe(colors(design).surface100);
      await waitFor(async () =>
        expect(JSON.parse((await AsyncStorage.getItem(APPEARANCE_KEY)) ?? '{}').design).toBe(design),
      );
      await first.unmount();

      await loadAppearanceChoice();
      await open();
      expect(radio(design).props.accessibilityState.selected).toBe(true);
      await fireEvent.press(radio('reps'));
      expect(shown.colors.brand).toBe(themes[shown.id].colors.brand);
      expect((await loadAppearanceChoice()).design).toBeUndefined();
    },
  );
});
