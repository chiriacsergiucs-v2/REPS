// Appearance on the phone (Task 721, ADR-031 point 7, ADR-032): the mode (system, light, dark) and the surface (glass,
// solid) the person chose on THIS device, the native counterpart of apps/web/src/platform/appearance. The choice is kept
// in AsyncStorage under one key of the device-store namespace and never sent anywhere. A device with no choice uses the
// defaults ("system and glass", ADR-031 point 7); the admin defaults are not read on the phone yet, so `defaults` is the
// fallback unless the provider is given others. `glassAllowed: false` always gives solid. The result picks one of the
// four token themes (@reps/tokens) for the ThemeProvider.
import { FALLBACK_DEFAULTS, type AppDefaults, type Mode, type Surface } from '@reps/shared/appearance';
import { logUnexpected } from '@reps/shared/logger';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ThemeId } from '@reps/tokens';
import { ThemeProvider, type BlurComponent } from '@reps/ui-native';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

/** What this device chose; `null` means no choice, so the default applies. */
export type AppearanceChoice = { mode: Mode | null; surface: Surface | null };

export const APPEARANCE_KEY = 'reps:device:v1:appearance';
const NO_CHOICE: AppearanceChoice = { mode: null, surface: null };

const isMode = (v: unknown): v is Mode => v === 'system' || v === 'light' || v === 'dark';
const isSurface = (v: unknown): v is Surface => v === 'glass' || v === 'solid';

/** A stored value that cannot be read counts as no choice (the app must always open); nothing is repaired. */
export function parseChoice(raw: string | null): AppearanceChoice {
  if (raw === null) return NO_CHOICE;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return NO_CHOICE;
    const record = value as Record<string, unknown>;
    return {
      mode: isMode(record.mode) ? record.mode : null,
      surface: isSurface(record.surface) ? record.surface : null,
    };
  } catch {
    return NO_CHOICE;
  }
}

/** The theme to draw. Pure; the order is: admin lock, device choice, default (the web's resolveAppearance). */
export function resolveThemeId(choice: AppearanceChoice, defaults: AppDefaults, systemDark: boolean): ThemeId {
  const mode = choice.mode ?? defaults.mode;
  const wanted = choice.surface ?? defaults.surface;
  const dark = mode === 'system' ? systemDark : mode === 'dark';
  const surface: Surface = defaults.glassAllowed ? wanted : 'solid';
  return `${dark ? 'dark' : 'light'}-${surface}`;
}

let loaded: AppearanceChoice = NO_CHOICE;

/** Reads the stored choice once at launch (setupPlatform, so the first frame already has the right theme). Never throws. */
export async function loadAppearanceChoice(): Promise<AppearanceChoice> {
  try {
    loaded = parseChoice(await AsyncStorage.getItem(APPEARANCE_KEY));
  } catch {
    logUnexpected({ source: 'platform.appearance', code: 'storage_unavailable' });
    loaded = NO_CHOICE;
  }
  return loaded;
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
};

const AppearanceContext = createContext<AppearanceValue>({
  choice: NO_CHOICE,
  defaults: FALLBACK_DEFAULTS,
  setChoice: () => undefined,
});

/** The device's choice, the defaults and the setter (applied at once, kept on this device). */
export function useAppearance(): AppearanceValue {
  return useContext(AppearanceContext);
}

/** The theme provider driven by the device's appearance choice. */
export function AppearanceProvider({
  blur = null,
  defaults = FALLBACK_DEFAULTS,
  children,
}: {
  blur?: BlurComponent | null;
  defaults?: AppDefaults;
  children: ReactNode;
}) {
  const [choice, setState] = useState<AppearanceChoice>(() => loaded);
  const systemDark = useColorScheme() === 'dark';
  const setChoice = useCallback((next: AppearanceChoice) => {
    setState(next);
    void saveAppearanceChoice(next);
  }, []);
  const value = useMemo(() => ({ choice, defaults, setChoice }), [choice, defaults, setChoice]);
  return (
    <AppearanceContext.Provider value={value}>
      <ThemeProvider themeId={resolveThemeId(choice, defaults, systemDark)} blur={blur}>
        {children}
      </ThemeProvider>
    </AppearanceContext.Provider>
  );
}
