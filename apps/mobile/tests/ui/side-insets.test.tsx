// Task 1048: on an iPhone Duo the window changes size while the app is open, and the status bar can stand on one side.
import { BottomSheet, ConfirmDialog, Screen, ThemeProvider } from '@reps/ui-native';
import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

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
