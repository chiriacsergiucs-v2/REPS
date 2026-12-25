// Generated from packages/tokens/tokens.json by `pnpm --filter @reps/tokens run generate`. Do not edit.
// The typed native theme (ADR-032, Task 705): six themes, colours, spacing, radius and the type scale. Glass surfaces keep
// their translucent colours; `glass`, `glassBlur` and `glassEdge` (the inset top highlight and the outer shadow,
// null in the solid and outline themes) are what the glass surface draws (Task 713). The font is the platform's system font (the token's CSS stack is web-only).

export const THEME_IDS = [
  'dark-glass',
  'dark-solid',
  'light-glass',
  'light-solid',
  'dark-outline',
  'light-outline',
] as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ThemeScheme = 'dark' | 'light';
export type ColorName =
  | 'surface100'
  | 'surface200'
  | 'cardBorder'
  | 'controlBorder'
  | 'ink'
  | 'muted'
  | 'brand'
  | 'brandInk'
  | 'accent'
  | 'fresh'
  | 'focus'
  | 'ok'
  | 'warn'
  | 'error';
export type SpacingName = 'space1' | 'space2' | 'space4' | 'space6';
export type RadiusName = 'md' | 'lg' | 'pill' | 'outlineCard' | 'outlineControl' | 'outlineInput';
export type TextStyleName = 'display' | 'title' | 'body' | 'caption';

export type TextStyle = {
  fontSize: number;
  lineHeight: number;
  fontWeight: '400' | '500' | '600' | '700' | '800';
};

export type GlassEdge = {
  highlight: { color: string; opacity: number; height: number } | null;
  shadow: { color: string; opacity: number; offsetX: number; offsetY: number; radius: number } | null;
};

export type NativeTheme = {
  id: ThemeId;
  scheme: ThemeScheme;
  /** True in the two glass themes: their surfaces draw a blur and the glass edge (Task 713). */
  glass: boolean;
  /** The glass edge: a 1px inset top highlight and an outer drop shadow (iOS shadow props); null in the solid and outline themes. */
  glassEdge: GlassEdge | null;
  colors: Record<ColorName, string>;
  text: Record<TextStyleName, TextStyle>;
  spacing: Record<SpacingName, number>;
  radius: Record<RadiusName, number>;
  /** The glass blur radius in px (the web's glass-blur); the native blur maps it to an intensity. */
  glassBlur: number;
};

const text: Record<TextStyleName, TextStyle> = {
  display: { fontSize: 34, lineHeight: 36, fontWeight: '800' },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  caption: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
};
const spacing: Record<SpacingName, number> = { space1: 4, space2: 8, space4: 16, space6: 24 };
const radius: Record<RadiusName, number> = {
  md: 14,
  lg: 26,
  pill: 999,
  outlineCard: 16,
  outlineControl: 8,
  outlineInput: 10,
};
const glassBlur = 22;

const raw = {
  'dark-glass': {
    id: 'dark-glass',
    scheme: 'dark',
    glass: true,
    glassEdge: {
      highlight: { color: '#ffffff', opacity: 0.35, height: 1 },
      shadow: { color: '#000000', opacity: 0.35, offsetX: 0, offsetY: 10, radius: 15 },
    },
    colors: {
      surface100: '#050507',
      surface200: '#ffffff14',
      cardBorder: '#ffffff2e',
      controlBorder: '#76767d',
      ink: '#ffffff',
      muted: '#ffffffa0',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#1eeaef',
      focus: '#92e82a',
      ok: '#92e82a',
      warn: '#ffb340',
      error: '#ff6b87',
    },
  },
  'dark-solid': {
    id: 'dark-solid',
    scheme: 'dark',
    glass: false,
    glassEdge: null,
    colors: {
      surface100: '#000000',
      surface200: '#1c1c1e',
      cardBorder: '#2c2c2e',
      controlBorder: '#76767d',
      ink: '#ffffff',
      muted: '#8e8e93',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#1eeaef',
      focus: '#92e82a',
      ok: '#92e82a',
      warn: '#ffb340',
      error: '#ff6b87',
    },
  },
  'light-glass': {
    id: 'light-glass',
    scheme: 'light',
    glass: true,
    glassEdge: {
      highlight: { color: '#ffffff', opacity: 1, height: 1 },
      shadow: { color: '#3c3c5a', opacity: 0.14, offsetX: 0, offsetY: 8, radius: 12 },
    },
    colors: {
      surface100: '#eef0f5',
      surface200: '#ffffff9e',
      cardBorder: '#ffffffd9',
      controlBorder: '#7c7c85',
      ink: '#0b0b0f',
      muted: '#5f5f68',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#12c5cf',
      focus: '#2f6b00',
      ok: '#2f6b00',
      warn: '#8a5a00',
      error: '#c4002f',
    },
  },
  'light-solid': {
    id: 'light-solid',
    scheme: 'light',
    glass: false,
    glassEdge: null,
    colors: {
      surface100: '#f2f2f7',
      surface200: '#ffffff',
      cardBorder: '#e5e5ea',
      controlBorder: '#7c7c85',
      ink: '#0b0b0f',
      muted: '#6b6b73',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#12c5cf',
      focus: '#2f6b00',
      ok: '#2f6b00',
      warn: '#8a5a00',
      error: '#c4002f',
    },
  },
  'dark-outline': {
    id: 'dark-outline',
    scheme: 'dark',
    glass: false,
    glassEdge: null,
    colors: {
      surface100: '#050507',
      surface200: '#0d0d0d99',
      cardBorder: '#f2f2f273',
      controlBorder: '#76767d',
      ink: '#ffffff',
      muted: '#ffffffa0',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#1eeaef',
      focus: '#92e82a',
      ok: '#92e82a',
      warn: '#ffb340',
      error: '#ff6b87',
    },
  },
  'light-outline': {
    id: 'light-outline',
    scheme: 'light',
    glass: false,
    glassEdge: null,
    colors: {
      surface100: '#f7f7f9',
      surface200: '#ffffffd9',
      cardBorder: '#0b0b0f40',
      controlBorder: '#7c7c85',
      ink: '#0b0b0f',
      muted: '#6b6b73',
      brand: '#92e82a',
      brandInk: '#000000',
      accent: '#fa114f',
      fresh: '#12c5cf',
      focus: '#2f6b00',
      ok: '#2f6b00',
      warn: '#8a5a00',
      error: '#c4002f',
    },
  },
} as const;

/** The outline themes draw their own shapes: inputs, cards and buttons take the outline radius tokens (ADR-055). */
const outlineRadius: Record<RadiusName, number> = {
  ...radius,
  md: radius.outlineInput,
  lg: radius.outlineCard,
  pill: radius.outlineControl,
};

export const themes: Record<ThemeId, NativeTheme> = Object.fromEntries(
  THEME_IDS.map((id) => [
    id,
    { ...raw[id], text, spacing, radius: id.endsWith('outline') ? outlineRadius : radius, glassBlur },
  ]),
) as Record<ThemeId, NativeTheme>;

/** The default theme: dark glass. */
export const DEFAULT_THEME_ID: ThemeId = 'dark-glass';
