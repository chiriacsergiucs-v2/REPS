// Generated from packages/tokens/tokens.json by `pnpm --filter @reps/tokens run generate`. Do not edit.
// The typed native theme (ADR-032, Task 705): four themes, colours, spacing, radius and the type scale. Glass surfaces keep
// their translucent colours but draw no blur and no edge shadow natively (solid fallback); `glass` and `glassBlur` are
// there for the native blur follow-up. The font is the platform's system font (the token's CSS stack is web-only).

export const THEME_IDS = ['dark-glass', 'dark-solid', 'light-glass', 'light-solid'] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ThemeScheme = 'dark' | 'light';
export type ColorName =
  'surface100' | 'surface200' | 'cardBorder' | 'ink' | 'muted' | 'brand' | 'brandInk' | 'accent' | 'fresh';
export type SpacingName = 'space1' | 'space2' | 'space4' | 'space6';
export type RadiusName = 'md' | 'lg' | 'pill';
export type TextStyleName = 'display' | 'title' | 'body' | 'caption';

export type TextStyle = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700' | '800';
};

export type NativeTheme = {
  id: ThemeId;
  scheme: ThemeScheme;
  /** True in the two glass themes; the native app draws them as solid surfaces for now. */
  glass: boolean;
  colors: Record<ColorName, string>;
  text: Record<TextStyleName, TextStyle>;
  spacing: Record<SpacingName, number>;
  radius: Record<RadiusName, number>;
  /** The glass blur radius in px, unused until native blur is decided. */
  glassBlur: number;
};

const text: Record<TextStyleName, TextStyle> = {
  display: { fontSize: 34, lineHeight: 36, fontWeight: '800' },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  caption: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
};
const spacing: Record<SpacingName, number> = { space1: 4, space2: 8, space4: 16, space6: 24 };
const radius: Record<RadiusName, number> = { md: 14, lg: 26, pill: 999 };
const glassBlur = 22;

const raw = {
  'dark-glass': {
    id: 'dark-glass',
    scheme: 'dark',
    glass: true,
    colors: {
      surface100: '#050507',
      surface200: '#ffffff14',
      cardBorder: '#ffffff2e',
      ink: '#ffffff',
      muted: '#ffffffa0',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#1eeaef',
    },
  },
  'dark-solid': {
    id: 'dark-solid',
    scheme: 'dark',
    glass: false,
    colors: {
      surface100: '#000000',
      surface200: '#1c1c1e',
      cardBorder: '#2c2c2e',
      ink: '#ffffff',
      muted: '#8e8e93',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#1eeaef',
    },
  },
  'light-glass': {
    id: 'light-glass',
    scheme: 'light',
    glass: true,
    colors: {
      surface100: '#eef0f5',
      surface200: '#ffffff9e',
      cardBorder: '#ffffffd9',
      ink: '#0b0b0f',
      muted: '#5f5f68',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#12c5cf',
    },
  },
  'light-solid': {
    id: 'light-solid',
    scheme: 'light',
    glass: false,
    colors: {
      surface100: '#f2f2f7',
      surface200: '#ffffff',
      cardBorder: '#e5e5ea',
      ink: '#0b0b0f',
      muted: '#6b6b73',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#12c5cf',
    },
  },
} as const;

export const themes: Record<ThemeId, NativeTheme> = Object.fromEntries(
  THEME_IDS.map((id) => [id, { ...raw[id], text, spacing, radius, glassBlur }]),
) as Record<ThemeId, NativeTheme>;

/** The default theme: dark glass. */
export const DEFAULT_THEME_ID: ThemeId = 'dark-glass';
