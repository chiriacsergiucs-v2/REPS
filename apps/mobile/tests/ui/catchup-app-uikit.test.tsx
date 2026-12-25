// Test catch-up (planning/test-gaps.md): Task 818 and Task 878 (ink error text), Audit L-9/L-13 (announcements), L-11/L-38/
// L-42/L-51/L-52 (sheets and keyboard insets, what Jest can see), L-12/L-32/L-33/L-34/L-41/L-49 (edges, marks, targets),
// L-87 (labels) and L-46/L-10/L-91 (ListRow chevron). Device behaviour is not covered here.
import { t } from '@reps/i18n';
import { themes, type ThemeId } from '@reps/tokens';
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Checkbox,
  ChoiceGroup,
  ConfirmDialog,
  ErrorCaption,
  KitStateView,
  ListRow,
  Loading,
  Screen,
  StatusBanner,
  TextField,
  ThemeProvider,
} from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TestInstance } from 'test-renderer';
import { DateField } from '../../src/features/DateField.tsx';
import { NoteField } from '../../src/features/ui.tsx';

jest.mock('expo-router', () => ({ Redirect: () => null }));

const LIGHT = ['light-glass', 'light-solid'] as const;
const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 34 } };
const themed = (ui: ReactElement, themeId: ThemeId = 'light-solid') =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider themeId={themeId}>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
const style = (node: TestInstance) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;
function ancestor(node: TestInstance | null, test: (props: Record<string, unknown>) => boolean): TestInstance {
  for (let at = node; at; at = at.parent) if (test(at.props)) return at;
  throw new Error('no ancestor matches');
}
const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
const platform = Platform.OS;

beforeEach(() => announce.mockClear());
afterEach(() => {
  Platform.OS = platform;
});

describe('error captions use ink, marked by an accent rule', () => {
  const MESSAGE = 'Valoarea nu este corectă';
  it.each(LIGHT)('ErrorCaption on %s', async (id) => {
    await themed(<ErrorCaption text={MESSAGE} />, id);
    const text = screen.getByText(MESSAGE);
    expect(style(text).color).toBe(themes[id].colors.ink);
    expect(style(text).color).not.toBe(themes[id].colors.accent);
    const box = ancestor(text.parent, (p) => style({ props: p } as TestInstance).borderLeftWidth !== undefined);
    expect(style(box).borderLeftColor).toBe(themes[id].colors.error);
  });
  it.each([
    ['NoteField', <NoteField key="n" label="Notă" value="" onChangeText={jest.fn()} errorText={MESSAGE} />],
    [
      'DateField',
      <DateField key="d" label="Data" value="" initial="2026-12-22" onChange={jest.fn()} errorText={MESSAGE} />,
    ],
    ['TextField', <TextField key="t" label="Câmp" value="" onChangeText={jest.fn()} errorText={MESSAGE} />],
  ])('%s shows its error in ink', async (_name, element) => {
    await themed(element);
    expect(style(screen.getByText(MESSAGE)).color).toBe(themes['light-solid'].colors.ink);
  });
});

describe('announcements', () => {
  it('speaks an appearing error once and makes it the hint of the field', async () => {
    const view = await themed(<TextField label="Kg" value="x" onChangeText={jest.fn()} />);
    expect(announce).not.toHaveBeenCalled();
    const withError = (
      <SafeAreaProvider initialMetrics={inset}>
        <ThemeProvider themeId="light-solid">
          <TextField label="Kg" value="x" onChangeText={jest.fn()} errorText="Scrie un număr" />
        </ThemeProvider>
      </SafeAreaProvider>
    );
    await view.rerender(withError);
    await view.rerender(withError);
    expect(announce.mock.calls).toEqual([['Scrie un număr']]);
    expect(screen.getByLabelText('Kg').props.accessibilityHint).toBe('Scrie un număr');
  });

  it.each([
    ['status banner', <StatusBanner key="s" message="Salvat" />],
    ['banner', <Banner key="b" tone="ok" text="Salvat" />],
    [
      'alert text',
      <AppText key="a" accessibilityRole="alert">
        Salvat
      </AppText>,
    ],
    [
      'kit error',
      <KitStateView key="k" state={{ kind: 'error', text: 'Salvat', retryLabel: 'Iar', onRetry: jest.fn() }} />,
    ],
  ])('%s is spoken once on iOS as it appears', async (_name, element) => {
    Platform.OS = 'ios';
    await themed(element);
    expect(announce.mock.calls).toEqual([['Salvat']]);
  });

  it('leaves the status banner to the live region on Android', async () => {
    Platform.OS = 'android';
    await themed(<StatusBanner message="Salvat" />);
    expect(announce).not.toHaveBeenCalled();
  });

  it('keeps live text quiet on mount and speaks a later change on iOS', async () => {
    Platform.OS = 'ios';
    const live = (text: string) => (
      <SafeAreaProvider initialMetrics={inset}>
        <ThemeProvider>
          <AppText accessibilityLiveRegion="polite">{text}</AppText>
        </ThemeProvider>
      </SafeAreaProvider>
    );
    const view = await render(live('martie'));
    expect(announce).not.toHaveBeenCalled();
    await view.rerender(live('aprilie'));
    expect(announce.mock.calls).toEqual([['aprilie']]);
  });
});

describe('sheets and dialogs', () => {
  const sheet = (onClose = jest.fn()) => (
    <BottomSheet open title="Titlu" onClose={onClose}>
      <Text>CONTENT</Text>
    </BottomSheet>
  );
  const escape = async () =>
    fireEvent(
      ancestor(screen.getByText('CONTENT'), (p) => typeof p.onAccessibilityEscape === 'function'),
      'accessibilityEscape',
    );

  it('the escape gesture closes the sheet, which has an opaque base and clears the bottom inset', async () => {
    const onClose = jest.fn();
    await themed(sheet(onClose), 'dark-glass');
    await escape();
    expect(onClose).toHaveBeenCalledTimes(1);
    const base = ancestor(screen.getByText('CONTENT'), (p) => p.accessibilityViewIsModal === true);
    expect(style(base).backgroundColor).toBe(themes['dark-glass'].colors.surface100);
    const scroll = ancestor(screen.getByText('CONTENT'), (p) => p.automaticallyAdjustKeyboardInsets !== undefined);
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle as never)).toMatchObject({
      paddingBottom: themes['dark-glass'].spacing.space6 + inset.insets.bottom,
    });
    expect(scroll.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it.each([
    [true, 'fade'],
    [false, 'slide'],
  ])('with Reduce Motion %s the sheet uses %s', async (reduce, animation) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduce);
    await themed(sheet());
    const modal = ancestor(screen.getByText('CONTENT'), (p) => p.animationType !== undefined);
    expect(modal.props.animationType).toBe(animation);
  });

  it('the escape gesture cancels a confirm dialog', async () => {
    const onCancel = jest.fn();
    await themed(
      <ConfirmDialog
        open
        title="Ștergi?"
        confirmLabel="Da"
        cancelLabel="Nu"
        onConfirm={jest.fn()}
        onCancel={onCancel}
      />,
    );
    const box = ancestor(screen.getByText('Ștergi?'), (p) => typeof p.onAccessibilityEscape === 'function');
    await fireEvent(box, 'accessibilityEscape');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('the escape gesture closes the date sheet and keeps the value', async () => {
    const onChange = jest.fn();
    await themed(<DateField label="Data" value="2026-12-07" initial="2026-12-07" onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Data' }));
    const box = ancestor(screen.getByTestId('date-time-picker'), (p) => typeof p.onAccessibilityEscape === 'function');
    await fireEvent(box, 'accessibilityEscape');
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a scrolling screen adjusts for the keyboard', async () => {
    await themed(
      <Screen scroll>
        <Text>CONTENT</Text>
      </Screen>,
    );
    expect(ancestor(screen.getByText('CONTENT'), (p) => p.automaticallyAdjustKeyboardInsets === true)).toBeTruthy();
  });
});

describe('selection, tone and edges without colour', () => {
  it.each(LIGHT)('on %s a chosen radio is checked and carries a mark', async (id) => {
    await themed(
      <ChoiceGroup
        legend="Unitate"
        value="kg"
        options={[
          { value: 'kg', label: 'kg' },
          { value: 'lb', label: 'lb' },
        ]}
        onChange={jest.fn()}
      />,
      id,
    );
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.props.accessibilityState.checked)).toEqual([true, false]);
    expect(screen.getAllByText('✓')).toHaveLength(1);
    expect(style(radios[1] as TestInstance).borderColor).toBe(themes[id].colors.controlBorder);
    for (const radio of radios) expect(style(radio).minHeight).toBe(44);
  });

  it('buttons, checkboxes and pressable rows are at least 44 points', async () => {
    await themed(
      <>
        <Button label="Apasă" onPress={jest.fn()} />
        <Checkbox label="Bifă" checked={false} onChange={jest.fn()} />
        <ListRow title="Rând" onPress={jest.fn()} />
      </>,
    );
    for (const node of [screen.getByRole('button', { name: 'Apasă' }), screen.getByRole('checkbox')])
      expect(style(node).minHeight).toBe(44);
    expect(style(screen.getByRole('button', { name: 'Rând' })).minHeight).toBe(44);
  });

  it('the banners mark each tone with its own sign', async () => {
    await themed(
      <>
        <StatusBanner message="info" />
        <StatusBanner tone="error" message="rău" />
        <Banner tone="warn" text="atenție" />
        <Banner tone="ok" text="bine" />
      </>,
    );
    // info (StatusBanner): icon-info. error (StatusBanner) and warn (Banner) share the alert icon (Task 914).
    const hidden = { includeHiddenElements: true };
    expect(screen.getAllByTestId('icon-info', hidden)).toHaveLength(1);
    expect(screen.getAllByTestId('icon-alert', hidden)).toHaveLength(2);
    expect(screen.getAllByTestId('icon-check', hidden)).toHaveLength(1);
  });

  it('a field with an error has the error border', async () => {
    await themed(<TextField label="Kg" value="" onChangeText={jest.fn()} errorText="Greșit" />);
    expect(style(screen.getByLabelText('Kg')).borderColor).toBe(themes['light-solid'].colors.error);
  });
});

describe('labels and the row chevron', () => {
  it('Loading is one accessible element named by its label', async () => {
    await themed(<Loading label={t('state.loading')} />);
    const node = screen.getByRole('progressbar', { name: t('state.loading') });
    expect(node.props.accessible).toBe(true);
  });

  it('a pressable row shows a chevron unless it has its own trailing element; a plain row shows none', async () => {
    const hidden = { includeHiddenElements: true };
    await themed(<ListRow title="Unu" onPress={jest.fn()} />);
    expect(screen.getByTestId('icon-chevron-right', hidden)).toBeTruthy();
    await themed(<ListRow title="Doi" onPress={jest.fn()} trailing={<Text>meniu</Text>} />);
    expect(screen.queryByTestId('icon-chevron-right', hidden)).toBeNull();
    await themed(<ListRow title="Trei" />);
    expect(screen.queryByTestId('icon-chevron-right', hidden)).toBeNull();
  });
});
