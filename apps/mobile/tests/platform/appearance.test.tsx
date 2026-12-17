// Task 721: the device's appearance choice: parsing, the theme it resolves to, and the provider that stores it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { AppText, useTheme } from '@reps/ui-native';
import { act, render, screen } from '@testing-library/react-native';
import {
  APPEARANCE_KEY,
  AppearanceProvider,
  loadAppearanceChoice,
  parseChoice,
  resolveThemeId,
  useAppearance,
} from '../../src/platform/appearance.tsx';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const none = { mode: null, surface: null } as const;

describe('parseChoice', () => {
  it('reads a stored choice and ignores anything unreadable', () => {
    expect(parseChoice('{"mode":"dark","surface":"solid"}')).toEqual({ mode: 'dark', surface: 'solid' });
    expect(parseChoice('{"mode":"blue","surface":3}')).toEqual(none);
    expect(parseChoice('not json')).toEqual(none);
    expect(parseChoice('7')).toEqual(none);
    expect(parseChoice(null)).toEqual(none);
  });
});

describe('resolveThemeId', () => {
  it('follows the system by default, with glass', () => {
    expect(resolveThemeId(none, FALLBACK_DEFAULTS, true)).toBe('dark-glass');
    expect(resolveThemeId(none, FALLBACK_DEFAULTS, false)).toBe('light-glass');
  });
  it('lets the device choice win over the system and the defaults', () => {
    expect(resolveThemeId({ mode: 'light', surface: 'solid' }, FALLBACK_DEFAULTS, true)).toBe('light-solid');
    expect(resolveThemeId({ mode: 'dark', surface: null }, FALLBACK_DEFAULTS, false)).toBe('dark-glass');
  });
  it('gives solid whenever glass is not allowed', () => {
    expect(
      resolveThemeId({ mode: 'dark', surface: 'glass' }, { ...FALLBACK_DEFAULTS, glassAllowed: false }, false),
    ).toBe('dark-solid');
  });
});

describe('AppearanceProvider', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  function Probe() {
    const { choice, setChoice } = useAppearance();
    const theme = useTheme();
    return (
      <>
        <AppText>{`${theme.id}|${choice.mode}|${choice.surface}`}</AppText>
        <AppText onPress={() => setChoice({ mode: 'dark', surface: 'solid' })}>choose</AppText>
      </>
    );
  }
  it('applies a choice at once and keeps it on this device', async () => {
    await render(
      <AppearanceProvider>
        <Probe />
      </AppearanceProvider>,
    );
    expect(screen.getByText(/^light-glass\|null\|null$/)).toBeTruthy();
    await act(async () => screen.getByText('choose').props.onPress());
    expect(screen.getByText('dark-solid|dark|solid')).toBeTruthy();
    expect(await AsyncStorage.getItem(APPEARANCE_KEY)).toBe('{"mode":"dark","surface":"solid"}');
  });
  it('loads the stored choice at launch, and treats a storage failure as no choice', async () => {
    await AsyncStorage.setItem(APPEARANCE_KEY, '{"mode":"light","surface":"solid"}');
    expect(await loadAppearanceChoice()).toEqual({ mode: 'light', surface: 'solid' });
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('x'));
    expect(await loadAppearanceChoice()).toEqual(none);
    expect(warn).toHaveBeenCalledWith('reps: unexpected storage_unavailable from platform.appearance');
    warn.mockRestore();
  });
});
