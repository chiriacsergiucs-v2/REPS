// Appearance on the phone (Task 721, ADR-031 point 7, ADR-032): the mode (system, light, dark) and the surface (outline,
// glass, solid) the person chose on THIS device, the native counterpart of apps/web/src/platform/appearance. The choice is kept
// in AsyncStorage under one key of the device-store namespace and never sent anywhere. A device with no choice uses the
// defaults ("system and outline", ADR-031 point 7 as amended by ADR-055). The admin defaults (`identity_app_settings`, read by getAppSettings
// after sign-in) are cached on the device like the web does and read at launch, so the first frame never waits for the
// network; any error or offline read keeps the cache or the fallback. `glassAllowed: false` and a phone that asks for
// reduced transparency (iOS; absent on Android) turn glass into solid (ADR-055). The result picks one of the six token themes
// (@reps/tokens) for the ThemeProvider.
import { settingsStore } from '@reps/device';
import {
  FALLBACK_DEFAULTS,
  parseAccentSettings,
  shownSurface,
  SURFACES,
  type Accent,
  type AppDefaults,
  type Mode,
  type Surface,
} from '@reps/shared/appearance';
import type { AccountId } from '@reps/shared/ids';
import { logUnexpected } from '@reps/shared/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeId } from '@reps/tokens';
import { parseDesignId, type DesignId } from '@reps/tokens/themes';
import { ThemeProvider, type BlurComponent } from '@reps/ui-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';

/** What this device chose; `null` means no choice, so the default applies. */
export type AppearanceChoice = { mode: Mode | null; surface: Surface | null; design?: DesignId };

export const APPEARANCE_KEY = 'reps:device:v1:appearance';
export const DEFAULTS_KEY = 'reps:device:v1:app-defaults';
const NO_CHOICE: AppearanceChoice = { mode: null, surface: null };

const isMode = (v: unknown): v is Mode => v === 'system' || v === 'light' || v === 'dark';
const isSurface = (v: unknown): v is Surface => SURFACES.some((surface) => surface === v);

/** A stored value that cannot be read counts as no choice (the app must always open); nothing is repaired. */
export function parseChoice(raw: string | null): AppearanceChoice {
  if (raw === null) return NO_CHOICE;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return NO_CHOICE;
    const record = value as Record<string, unknown>;
    const design = parseDesignId(record.design);
    return {
      mode: isMode(record.mode) ? record.mode : null,
      surface: isSurface(record.surface) ? record.surface : null,
      ...(design && design !== 'barbat' ? { design } : {}),
    };
  } catch {
    return NO_CHOICE;
  }
}

/** The theme to draw. Pure; the order is: admin lock, device choice, default (the web's resolveAppearance). */
export function resolveThemeId(
  choice: AppearanceChoice,
  defaults: AppDefaults,
  systemDark: boolean,
  reducedTransparency = false,
): ThemeId {
  const mode = choice.mode ?? defaults.mode;
  const wanted = choice.surface ?? defaults.surface;
  const dark = mode === 'system' ? systemDark : mode === 'dark';
  const surface = shownSurface(wanted, !defaults.glassAllowed || reducedTransparency);
  return `${dark ? 'dark' : 'light'}-${surface}`;
}

/** The cached admin defaults; a value that cannot be read gives the fallback for that field (the web's readDefaults). */
export function parseDefaults(raw: string | null): AppDefaults {
  let record: Record<string, unknown> = {};
  try {
    const value: unknown = raw === null ? null : JSON.parse(raw);
    if (typeof value === 'object' && value !== null) record = value as Record<string, unknown>;
  } catch {
    // Unreadable: all fallbacks.
  }
  return {
    mode: isMode(record.mode) ? record.mode : FALLBACK_DEFAULTS.mode,
    surface: isSurface(record.surface) ? record.surface : FALLBACK_DEFAULTS.surface,
    glassAllowed: typeof record.glassAllowed === 'boolean' ? record.glassAllowed : FALLBACK_DEFAULTS.glassAllowed,
  };
}

let loaded: AppearanceChoice = NO_CHOICE;
let loadedDefaults: AppDefaults = FALLBACK_DEFAULTS;

/**
 * Reads the stored choice and the cached admin defaults once at launch (setupPlatform, so the first frame already has
 * the right theme). Never throws and never touches the network.
 */
export async function loadAppearanceChoice(): Promise<AppearanceChoice> {
  try {
    const [choice, defaults] = await Promise.all([
      AsyncStorage.getItem(APPEARANCE_KEY),
      AsyncStorage.getItem(DEFAULTS_KEY),
    ]);
    loaded = parseChoice(choice);
    loadedDefaults = parseDefaults(defaults);
  } catch {
    logUnexpected({ source: 'platform.appearance', code: 'storage_unavailable' });
    loaded = NO_CHOICE;
    loadedDefaults = FALLBACK_DEFAULTS;
  }
  return loaded;
}

async function saveDefaults(defaults: AppDefaults): Promise<void> {
  try {
    await AsyncStorage.setItem(DEFAULTS_KEY, JSON.stringify(defaults));
  } catch {
    logUnexpected({ source: 'platform.appearance', code: 'storage_unavailable' });
  }
}

/** Whether the phone asks for less transparency (iOS); where the setting does not exist the answer is false. */
export async function readReducedTransparency(): Promise<boolean> {
  try {
    return (await AccessibilityInfo.isReduceTransparencyEnabled?.()) === true;
  } catch {
    return false;
  }
}

/** Calls `onChange` when the setting changes (iOS event); returns the stop function. Nothing happens where it is absent. */
export function watchReducedTransparency(onChange: (reduced: boolean) => void): () => void {
  try {
    const subscription = AccessibilityInfo.addEventListener('reduceTransparencyChanged', onChange);
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}

async function saveAppearanceChoice(choice: AppearanceChoice): Promise<void> {
  try {
    await AsyncStorage.setItem(APPEARANCE_KEY, JSON.stringify(choice));
  } catch {
    // Storage blocked: the choice lasts until the app closes (applied already), nothing else to do.
    logUnexpected({ source: 'platform.appearance', code: 'storage_unavailable' });
  }
}

type AppearanceValue = {
  choice: AppearanceChoice;
  defaults: AppDefaults;
  setChoice: (choice: AppearanceChoice) => void;
  /** Takes the admin defaults just read and keeps them on this device. */
  setDefaults: (defaults: AppDefaults) => void;
  /** The chosen accent (Task 228, F-124), kept on this device for the bound account (Task 229). */
  accent: Accent;
  setAccent: (accent: Accent) => void;
  /** Shows the account's stored accent, `brand` for nobody, and keeps later choices for that account. */
  bindAccount: (accountId: AccountId | null) => void;
};

const AppearanceContext = createContext<AppearanceValue>({
  choice: NO_CHOICE,
  defaults: FALLBACK_DEFAULTS,
  setChoice: () => undefined,
  setDefaults: () => undefined,
  accent: 'brand',
  setAccent: () => undefined,
  bindAccount: () => undefined,
});

/** The device's choice, the defaults and the setter (applied at once, kept on this device). */
export function useAppearance(): AppearanceValue {
  return useContext(AppearanceContext);
}

/** The theme provider driven by the device's appearance choice. */
export function AppearanceProvider({
  blur = null,
  defaults,
  children,
}: {
  blur?: BlurComponent | null;
  /** Fixes the defaults (tests); otherwise the cached admin defaults apply, then the ones read after sign-in. */
  defaults?: AppDefaults;
  children: ReactNode;
}) {
  const [choice, setState] = useState<AppearanceChoice>(() => loaded);
  const [stored, setStored] = useState<AppDefaults>(() => loadedDefaults);
  const [reduced, setReduced] = useState(false);
  const [accent, setShownAccent] = useState<Accent>('brand');
  const owner = useRef<AccountId | null>(null);
  // Counts bindings and choices, so a late read never overwrites a newer one.
  const accentChanges = useRef(0);
  const bindAccount = useCallback((accountId: AccountId | null) => {
    owner.current = accountId;
    const at = (accentChanges.current += 1);
    setShownAccent('brand');
    if (!accountId) return;
    void settingsStore.get<{ accountId: AccountId; accent: Accent }>(accountId, parseAccentSettings).then((found) => {
      if (accentChanges.current === at && found.ok && found.value) setShownAccent(found.value.accent);
    });
  }, []);
  const setAccent = useCallback((next: Accent) => {
    accentChanges.current += 1;
    setShownAccent(next);
    const accountId = owner.current;
    if (!accountId) return;
    void settingsStore.put({ accountId, accent: next }).then((saved) => {
      // Storage blocked: the choice lasts until the app closes.
      if (!saved.ok) logUnexpected({ source: 'platform.appearance', code: 'storage_unavailable' });
    });
  }, []);
  const systemDark = useColorScheme() === 'dark';
  useEffect(() => {
    let live = true;
    void readReducedTransparency().then((value) => {
      if (live) setReduced(value);
    });
    const stop = watchReducedTransparency(setReduced);
    return () => {
      live = false;
      stop();
    };
  }, []);
  const effective = defaults ?? stored;
  const setDefaults = useCallback((next: AppDefaults) => {
    setStored(next);
    void saveDefaults(next);
  }, []);
  const setChoice = useCallback((next: AppearanceChoice) => {
    setState(next);
    void saveAppearanceChoice(next);
  }, []);
  const value = useMemo(
    () => ({ choice, defaults: effective, setChoice, setDefaults, accent, setAccent, bindAccount }),
    [choice, effective, setChoice, setDefaults, accent, setAccent, bindAccount],
  );
  return (
    <AppearanceContext.Provider value={value}>
      <ThemeProvider
        themeId={resolveThemeId(choice, effective, systemDark, reduced)}
        design={choice.design ?? 'barbat'}
        blur={blur}
        accent={accent}
      >
        {children}
      </ThemeProvider>
    </AppearanceContext.Provider>
  );
}

/** What `getAppSettings` answers, as far as the phone needs it. */
export type ReadAppSettings = () => Promise<{ ok: true; value: { defaults: AppDefaults } } | { ok: false }>;

/**
 * After sign-in reads the admin defaults once and applies them; an error or offline read changes nothing (the cached
 * defaults or the fallback stay, the first frame is never held). Mirrors the web's AppearanceSync.
 */
export function useAppDefaultsSync(signedIn: boolean, read: ReadAppSettings): void {
  const { setDefaults } = useAppearance();
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void read()
      .then((result) => {
        if (live && result.ok) setDefaults(result.value.defaults);
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [signedIn, read, setDefaults]);
}

/** Keeps the accent with the signed-in account (Task 229); `null` while nobody is signed in. */
export function useAccountAccent(accountId: AccountId | null): void {
  const { bindAccount } = useAppearance();
  useEffect(() => {
    bindAccount(accountId);
  }, [accountId, bindAccount]);
}
