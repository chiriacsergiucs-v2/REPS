// Task 1048: on an iPhone Duo the window changes size while the app is open, and the status bar can stand on one side.
import { BottomSheet, ConfirmDialog, Screen, ThemeProvider } from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Dimensions, StyleSheet, Text, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DateField } from '../../src/features/DateField.tsx';
import { Sparkline } from '../../src/features/food/Sparkline.tsx';

const RAIL = 84;
const folded = { frame: { x: 0, y: 0, width: 466, height: 678 }, insets: { top: 0, left: 0, right: RAIL, bottom: 20 } };

const show = (ui: ReactElement) =>
  render(
    <SafeAreaProvider initialMetrics={folded}>
      <ThemeProvider>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );

type Found = { props: Record<string, unknown> };
/** The [left, right] paddings of every view that sets both. */
const sidePaddings = (found: Found[]) =>
  found.flatMap(({ props }) =>
    [props.style, props.contentContainerStyle].flatMap((style) => {
      const { paddingLeft, paddingRight } = (StyleSheet.flatten(style as ViewStyle) ?? {}) as ViewStyle;
      return paddingLeft === undefined ? [] : [Number(paddingRight) - Number(paddingLeft)];
    }),
  );

it('a sheet keeps its content and its footer clear of a status bar on the right', async () => {
  const view = await show(
    <BottomSheet open title="Titlu" onClose={jest.fn()} footer={<Text>Gata</Text>}>
      <Text>Conținut</Text>
    </BottomSheet>,
  );
  expect(sidePaddings(view.container.queryAll(() => true) as unknown as Found[])).toEqual([RAIL, RAIL]);
});

it('a question keeps clear of a status bar on the right', async () => {
  const view = await show(
    <ConfirmDialog open title="Titlu" confirmLabel="Da" cancelLabel="Nu" onConfirm={jest.fn()} onCancel={jest.fn()} />,
  );
  expect(sidePaddings(view.container.queryAll(() => true) as unknown as Found[])).toEqual([RAIL]);
});

it('the page glow is drawn in a fixed box stretched to the view, so it follows the window size', async () => {
  const view = await show(<Screen>{null}</Screen>);
  const nodes = view.container.queryAll(() => true) as unknown as Found[];
  expect(nodes.filter(({ props }) => props.vbWidth === 100 && props.align === 'none')).toHaveLength(1);
});

describe('the calendar', () => {
  const start = Dimensions.get('window');
  afterEach(() => Dimensions.set({ window: start }));

  it.each([
    ['a folded iPhone Duo', 466, RAIL, 14],
    ['an iPhone 17', 402, 0, 24],
  ])('on %s keeps the 320 points it needs', async (_name, width, right, side) => {
    Dimensions.set({ window: { ...start, width } });
    await render(
      <SafeAreaProvider initialMetrics={{ frame: { ...folded.frame, width }, insets: { ...folded.insets, right } }}>
        <ThemeProvider>
          <DateField label="Data" value="2026-12-01" initial="2026-12-01" onChange={jest.fn()} />
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Data' }));
    const nodes = screen.container.queryAll(() => true) as unknown as Found[];
    const styles = nodes.map(({ props }) => (StyleSheet.flatten(props.style as ViewStyle) ?? {}) as ViewStyle);
    expect(styles.filter((s) => s.paddingLeft === side && s.paddingRight === side + right)).toHaveLength(1);
  });
});

it('the sparkline grows with a phone and only gets wider on an unfolded window', async () => {
  await show(<Sparkline points={[]} label="Evoluție" />);
  const ratioAt = async (width: number) => {
    await fireEvent(screen.getByLabelText('Evoluție'), 'layout', { nativeEvent: { layout: { width } } });
    return Number(StyleSheet.flatten(screen.getByLabelText('Evoluție').props.style).aspectRatio);
  };
  expect(370 / (await ratioAt(370))).toBeCloseTo(118.4);
  expect(835 / (await ratioAt(835))).toBeCloseTo(144);
});

it('the strip behind the clock shows the page glow at the window height, so it has no edge', async () => {
  const { height } = Dimensions.get('window');
  await render(
    <SafeAreaProvider initialMetrics={{ ...folded, insets: { ...folded.insets, top: 82 } }}>
      <ThemeProvider>
        <Screen scroll>{null}</Screen>
      </ThemeProvider>
    </SafeAreaProvider>,
  );
  const nodes = screen.container.queryAll(() => true) as unknown as Found[];
  const styles = nodes.map(({ props }) => (StyleSheet.flatten(props.style as ViewStyle) ?? {}) as ViewStyle);
  expect(nodes.filter(({ props }) => props.vbWidth === 100 && props.align === 'none')).toHaveLength(2);
  expect(styles.filter((s) => s.height === 82 && s.overflow === 'hidden')).toHaveLength(1);
  expect(styles.filter((s) => s.height === height)).toHaveLength(1);
});
