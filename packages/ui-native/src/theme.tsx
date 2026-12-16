// The theme the components read (ADR-032, Task 705): one of the four token themes, dark glass by default. Components take
// every colour, size and radius from it and never branch on the theme id.
import { DEFAULT_THEME_ID, themes, type NativeTheme, type ThemeId } from '@ritm/tokens';
import { createContext, useContext, type ReactNode } from 'react';

const ThemeContext = createContext<NativeTheme>(themes[DEFAULT_THEME_ID]);

/** Gives the components below it a token theme; `themeId` defaults to dark glass. */
export function ThemeProvider({ themeId = DEFAULT_THEME_ID, children }: { themeId?: ThemeId; children: ReactNode }) {
  return <ThemeContext.Provider value={themes[themeId]}>{children}</ThemeContext.Provider>;
}

/** The current token theme. */
export function useTheme(): NativeTheme {
  return useContext(ThemeContext);
}

/** The status bar's text over a theme's page: light text on the dark themes, dark text on the light ones. */
export function statusBarStyle(theme: NativeTheme): 'light' | 'dark' {
  return theme.scheme === 'dark' ? 'light' : 'dark';
}
