// Task 721: the device's appearance choice: parsing, the theme it resolves to, and the provider that stores it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { FALLBACK_DEFAULTS } from '@reps/shared/appearance';
import { AppText, useTheme } from '@reps/ui-native';
import { act, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import {
  APPEARANCE_KEY,
  AppearanceProvider,
  DEFAULTS_KEY,
  loadAppearanceChoice,
  parseChoice,
  parseDefaults,
  readReducedTransparency,
  resolveThemeId,
  useAppDefaultsSync,
  useAppearance,
  watchReducedTransparency,
  type ReadAppSettings,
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
  it('follows the system by default, with outline', () => {
    expect(resolveThemeId(none, FALLBACK_DEFAULTS, true)).toBe('dark-outline');
    expect(resolveThemeId(none, FALLBACK_DEFAULTS, false)).toBe('light-outline');
  });
  it('lets the device choice win over the system and the defaults', () => {
    expect(resolveThemeId({ mode: 'light', surface: 'solid' }, FALLBACK_DEFAULTS, true)).toBe('light-solid');
    expect(resolveThemeId({ mode: 'dark', surface: null }, FALLBACK_DEFAULTS, false)).toBe('dark-outline');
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
    expect(screen.getByText(/^light-outline\|null\|null$/)).toBeTruthy();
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

describe('admin defaults cache', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });
  it('reads each field of the cache and falls back per field', () => {
    expect(parseDefaults('{"mode":"dark","surface":"solid","glassAllowed":false}')).toEqual({
      mode: 'dark',
      surface: 'solid',
      glassAllowed: false,
    });
    expect(parseDefaults('{"mode":"x","glassAllowed":"no"}')).toEqual(FALLBACK_DEFAULTS);
    expect(parseDefaults('nope')).toEqual(FALLBACK_DEFAULTS);
    expect(parseDefaults(null)).toEqual(FALLBACK_DEFAULTS);
  });
  function Probe() {
    const { defaults } = useAppearance();
    const theme = useTheme();
    return <AppText>{`${theme.id}|${defaults.mode}|${defaults.glassAllowed}`}</AppText>;
  }
  function Sync({ signedIn, read }: { signedIn: boolean; read: ReadAppSettings }) {
    useAppDefaultsSync(signedIn, read);
    return <Probe />;
  }
  const admin = { mode: 'dark', surface: 'glass', glassAllowed: false } as const;
  it('uses the cached defaults at launch, then the ones read after sign-in, and keeps them', async () => {
    await AsyncStorage.setItem(DEFAULTS_KEY, '{"mode":"light","surface":"glass","glassAllowed":true}');
    await loadAppearanceChoice();
    const read = jest.fn<ReturnType<ReadAppSettings>, []>(async () => ({ ok: true, value: { defaults: admin } }));
    const view = await render(
      <AppearanceProvider>
        <Sync signedIn={false} read={read} />
      </AppearanceProvider>,
    );
    expect(screen.getByText('light-glass|light|true')).toBeTruthy();
    expect(read).not.toHaveBeenCalled();
    await view.rerender(
      <AppearanceProvider>
        <Sync signedIn read={read} />
      </AppearanceProvider>,
    );
    expect(await screen.findByText('dark-solid|dark|false')).toBeTruthy();
    expect(await AsyncStorage.getItem(DEFAULTS_KEY)).toBe(JSON.stringify(admin));
  });
  it('keeps the fallback (system, outline) when the read fails, is refused or throws', async () => {
    await loadAppearanceChoice();
    for (const read of [
      async () => ({ ok: false }) as const,
      async (): ReturnType<ReadAppSettings> => {
        throw new Error('offline');
      },
    ]) {
      const view = await render(
        <AppearanceProvider>
          <Sync signedIn read={read} />
        </AppearanceProvider>,
      );
      expect(screen.getByText('light-outline|system|true')).toBeTruthy();
      await view.unmount();
    }
    expect(await AsyncStorage.getItem(DEFAULTS_KEY)).toBeNull();
  });
});

describe('reduced transparency', () => {
  it('gives solid whatever the choice, when the phone asks for it', () => {
    const glass = { mode: 'dark', surface: 'glass' } as const;
    expect(resolveThemeId(glass, FALLBACK_DEFAULTS, false, true)).toBe('dark-solid');
    expect(resolveThemeId(glass, FALLBACK_DEFAULTS, false, false)).toBe('dark-glass');
  });
  it('reads the setting and tells when it is absent or fails (Android)', async () => {
    const info = AccessibilityInfo as { isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined };
    const original = info.isReduceTransparencyEnabled;
    info.isReduceTransparencyEnabled = async () => true;
    expect(await readReducedTransparency()).toBe(true);
    info.isReduceTransparencyEnabled = undefined;
    expect(await readReducedTransparency()).toBe(false);
    info.isReduceTransparencyEnabled = async () => {
      throw new Error('x');
    };
    expect(await readReducedTransparency()).toBe(false);
    info.isReduceTransparencyEnabled = original;
  });
  it('follows the change event and stops listening on unmount', async () => {
    let emit: (value: boolean) => void = () => undefined;
    const remove = jest.fn();
    const add = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
      name: string,
      handler: (value: boolean) => void,
    ) => {
      if (name === 'reduceTransparencyChanged') emit = handler;
      return { remove };
    }) as never);
    const original = (AccessibilityInfo as { isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined })
      .isReduceTransparencyEnabled;
    (
      AccessibilityInfo as { isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined }
    ).isReduceTransparencyEnabled = async () => false;
    function Theme() {
      return <AppText>{useTheme().id}</AppText>;
    }
    const view = await render(
      <AppearanceProvider defaults={{ ...FALLBACK_DEFAULTS, surface: 'glass' }}>
        <Theme />
      </AppearanceProvider>,
    );
    expect(screen.getByText('light-glass')).toBeTruthy();
    await act(async () => emit(true));
    expect(screen.getByText('light-solid')).toBeTruthy();
    await act(async () => emit(false));
    expect(screen.getByText('light-glass')).toBeTruthy();
    await view.unmount();
    expect(remove).toHaveBeenCalled();
    add.mockRestore();
    (
      AccessibilityInfo as { isReduceTransparencyEnabled?: (() => Promise<boolean>) | undefined }
    ).isReduceTransparencyEnabled = original;
  });
  it('does nothing when the event cannot be subscribed to', () => {
    const add = jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(() => {
      throw new Error('unsupported');
    });
    expect(() => watchReducedTransparency(() => undefined)()).not.toThrow();
    add.mockRestore();
  });
});
