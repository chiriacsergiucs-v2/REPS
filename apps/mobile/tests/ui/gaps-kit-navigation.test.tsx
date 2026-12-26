// Tasks 919 and 917 (planning/test-gaps.md): TopBar and NavBar (names, roles, states), the tab press and reselect of the
// signed-in shell, hiding while the Android keyboard is open, and the Outline tab marker on the current tab.
import { t } from '@reps/i18n';
import { themes, type ThemeId } from '@reps/tokens';
import { NavBar, ThemeProvider, TopBar, type NavItem } from '@reps/ui-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Keyboard, Platform, StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TestInstance } from 'test-renderer';
import TabsLayout from '../../app/(app)/(tabs)/_layout.tsx';

const mockEmit = jest.fn();
const mockNavigateToTab = jest.fn();
const mockRoutes = ['journal', 'food', 'strength', 'progress', 'connections', 'account'].map((name) => ({
  key: `${name}-key`,
  name,
}));
// The navigator is replaced by its tab bar only, so the shell's own bar is what is pressed.
jest.mock('expo-router', () => {
  const Tabs = ({ tabBar }: { tabBar: (props: unknown) => unknown }) =>
    tabBar({
      state: { index: 0, routes: mockRoutes },
      emitter: { emit: mockEmit },
      navigateToTab: mockNavigateToTab,
    });
  Tabs.Screen = () => null;
  return { Tabs, useScrollToTop: () => undefined };
});
jest.mock('../../src/features/identity/ConsentGate.tsx', () => ({ consentScreenLayout: () => null }));

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 24, left: 0, right: 0, bottom: 34 } };
const themed = (ui: ReactElement, themeId: ThemeId = 'dark-solid') =>
  render(
    <SafeAreaProvider initialMetrics={inset}>
      <ThemeProvider themeId={themeId}>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
const flat = (node: TestInstance) =>
  (StyleSheet.flatten(node.props.style as never) ?? {}) as Record<string, unknown>;
const items = (onPress = jest.fn()): NavItem[] => [
  { key: 'a', label: 'Jurnal', icon: 'notebook', current: true, onPress },
  { key: 'b', label: 'Mâncare', icon: 'bowl', current: false, onPress },
];
const platform = Platform.OS;

beforeEach(() => {
  jest.clearAllMocks();
  mockEmit.mockReturnValue({ defaultPrevented: false });
});
afterEach(() => {
  Platform.OS = platform;
  jest.restoreAllMocks();
});

describe('TopBar', () => {
  it('shows the wordmark and a named account button that carries its selected state', async () => {
    const onAccount = jest.fn();
    await themed(<TopBar wordmark="reps." accountLabel="Cont" accountCurrent onAccount={onAccount} />);
    expect(screen.getByText('reps.')).toBeTruthy();
    const account = screen.getByRole('button', { name: 'Cont' });
    expect(account).toBeSelected();
    await fireEvent.press(account);
    expect(onAccount).toHaveBeenCalledTimes(1);
  });
});

describe('NavBar', () => {
  it('names each tab, marks the current one selected and passes a press on', async () => {
    const onPress = jest.fn();
    await themed(<NavBar items={items(onPress)} />);
    expect(screen.getByRole('tab', { name: 'Jurnal' })).toBeSelected();
    expect(screen.getByRole('tab', { name: 'Mâncare' })).not.toBeSelected();
    await fireEvent.press(screen.getByRole('tab', { name: 'Mâncare' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('hides while the Android keyboard is open and comes back when it closes', async () => {
    Platform.OS = 'android';
    const listeners: Record<string, () => void> = {};
    const remove = jest.fn();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, listener: () => void) => {
      listeners[event] = listener;
      return { remove };
    }) as never);
    const { unmount } = await themed(<NavBar items={items()} />);
    await act(async () => listeners.keyboardDidShow?.());
    expect(screen.queryByRole('tab', { name: 'Jurnal' })).toBeNull();
    await act(async () => listeners.keyboardDidHide?.());
    expect(screen.getByRole('tab', { name: 'Jurnal' })).toBeTruthy();
    await unmount();
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['dark-outline', themes['dark-outline'].colors.brand],
    ['light-outline', themes['light-outline'].colors.focus],
  ] as const)('on %s the marker shows on the current tab only', async (themeId, color) => {
    await themed(<NavBar items={items()} />, themeId);
    const marks = (name: string) => screen.getByRole('tab', { name }).queryAll((node) => flat(node).height === 4);
    expect(marks('Jurnal')).toHaveLength(1);
    expect(flat(marks('Jurnal')[0] as TestInstance).backgroundColor).toBe(color);
    expect(marks('Mâncare')).toHaveLength(0);
  });

  it('a glass theme draws no edge marker', async () => {
    await themed(<NavBar items={items()} />, 'dark-glass');
    expect(screen.getByRole('tab', { name: 'Jurnal' }).queryAll((node) => flat(node).height === 4)).toHaveLength(0);
  });
});

describe('the shell tab bar', () => {
  it('has the five tabs and no account tab, with the current one selected', async () => {
    await themed(<TabsLayout />);
    expect(screen.getAllByRole('tab')).toHaveLength(5);
    expect(screen.getByRole('tab', { name: t('nav.journal') })).toBeSelected();
    expect(screen.queryByRole('tab', { name: t('nav.account') })).toBeNull();
  });

  it('a press emits tabPress and opens the tab; pressing the current tab emits it again for scroll to top', async () => {
    await themed(<TabsLayout />);
    await fireEvent.press(screen.getByRole('tab', { name: t('nav.food') }));
    expect(mockEmit).toHaveBeenLastCalledWith({ type: 'tabPress', target: 'food-key', canPreventDefault: true });
    expect(mockNavigateToTab).toHaveBeenLastCalledWith('food-key');
    await fireEvent.press(screen.getByRole('tab', { name: t('nav.journal') }));
    expect(mockEmit).toHaveBeenLastCalledWith({ type: 'tabPress', target: 'journal-key', canPreventDefault: true });
    expect(mockNavigateToTab).toHaveBeenLastCalledWith('journal-key');
  });

  it('a prevented tabPress does not navigate', async () => {
    mockEmit.mockReturnValue({ defaultPrevented: true });
    await themed(<TabsLayout />);
    await fireEvent.press(screen.getByRole('tab', { name: t('nav.food') }));
    expect(mockNavigateToTab).not.toHaveBeenCalled();
  });
});
