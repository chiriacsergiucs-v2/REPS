// The theme the components read (ADR-032, Task 705): one of the six token themes, dark glass by default. Components take
// every colour, size and radius from it and never branch on the theme id; the bars and the page glow ask `useSurfaceKind`.
import { DEFAULT_THEME_ID, themes, type NativeTheme, type ThemeId } from '@reps/tokens';
import { applyDesign, type DesignId } from '@reps/tokens/themes';
import { createContext, useContext, useMemo, type ComponentType, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';

export type BarTone = 'brand' | 'accent' | 'fresh';

/** The design-system artifact's sheet scrim. */
export const SCRIM = 'rgba(0, 0, 0, 0.35)';

const ThemeContext = createContext<NativeTheme>(themes[DEFAULT_THEME_ID]);

/** A blur view the app supplies (expo-blur's BlurView); the kit imports no native module itself (Task 713). */
export type BlurComponent = ComponentType<{
  intensity?: number;
  tint?: 'dark' | 'light';
  style?: StyleProp<ViewStyle>;
}>;
const BlurContext = createContext<BlurComponent | null>(null);

/** Which of the three surfaces (ADR-031, ADR-055) the theme draws: the bars and the page glow differ by it. */
export function useSurfaceKind(): 'glass' | 'solid' | 'outline' {
  const { id, glass } = useTheme();
  if (glass) return 'glass';
  return id.endsWith('outline') ? 'outline' : 'solid';
}

const DesignContext = createContext<DesignId>('reps');

/** The catalogue theme over the token theme (ADR-053): the page glow is the design's own. */
export function useDesign(): DesignId {
  return useContext(DesignContext);
}

/**
 * Gives the components below it a token theme; `themeId` defaults to dark glass. `blur` is the blur view the glass
 * surfaces draw over; without it they keep the translucent fill and the glass edge only. `accent` names the theme colour
 * that takes the brand's place (Task 228, F-124); `brand` is the design system's own value.
 */
export function ThemeProvider({
  themeId = DEFAULT_THEME_ID,
  blur = null,
  accent = 'brand',
  design = 'reps',
  children,
}: {
  themeId?: ThemeId;
  blur?: BlurComponent | null;
  accent?: BarTone;
  /** The catalogue theme over the token theme (ADR-053); `reps` is the token theme unchanged. */
  design?: DesignId;
  children: ReactNode;
}) {
  const theme = useMemo<NativeTheme>(() => {
    const base = applyDesign(themes[themeId], design);
    if (accent === 'brand') return base;
    // Light catalogue themes: a chosen accent is darker than the brand, so the text on it is white (WCAG 1.4.3).
    const whiteInk = base.scheme === 'light' && (design === 'quiet-luxury' || design === 'liquid-glass');
    const brandInk = whiteInk ? '#ffffff' : base.colors.brandInk;
    return { ...base, colors: { ...base.colors, brand: base.colors[accent], brandInk } };
  }, [themeId, accent, design]);
  return (
    <ThemeContext.Provider value={theme}>
      <DesignContext.Provider value={design}>
        <BlurContext.Provider value={blur}>{children}</BlurContext.Provider>
      </DesignContext.Provider>
    </ThemeContext.Provider>
  );
}

/** The blur view the app gave the theme, or null. */
export function useBlur(): BlurComponent | null {
  return useContext(BlurContext);
}

/** The current token theme. */
export function useTheme(): NativeTheme {
  return useContext(ThemeContext);
}

/** The status bar's text over a theme's page: light text on the dark themes, dark text on the light ones. */
export function statusBarStyle(theme: NativeTheme): 'light' | 'dark' {
  return theme.scheme === 'dark' ? 'light' : 'dark';
}
