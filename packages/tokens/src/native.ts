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
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '500' },
};
const spacing: Record<SpacingName, number> = { space1: 4, space2: 8, space4: 16, space6: 24 };
const radius: Record<RadiusName, number> = {
  md: 20,
  lg: 28,
  pill: 999,
  outlineCard: 28,
  outlineControl: 999,
  outlineInput: 20,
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
      surface100: '#0f1424',
      surface200: '#ffffff12',
      cardBorder: '#ffffff2e',
      controlBorder: '#7b83a3',
      ink: '#f4f4f8',
      muted: '#b9bdd0',
      brand: '#7aa2ff',
      brandInk: '#000000',
      accent: '#a5b4fc',
      fresh: '#5eead4',
      focus: '#bfdbfe',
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
      surface100: '#0f1424',
      surface200: '#1a2036',
      cardBorder: '#7aa2ff4d',
      controlBorder: '#7b83a3',
      ink: '#f4f4f8',
      muted: '#b9bdd0',
      brand: '#7aa2ff',
      brandInk: '#000000',
      accent: '#a5b4fc',
      fresh: '#5eead4',
      focus: '#bfdbfe',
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
      surface100: '#f6f9fc',
      surface200: '#ffffffb8',
      cardBorder: '#2563eb40',
      controlBorder: '#6b7280',
      ink: '#1e1b2e',
      muted: '#474156',
      brand: '#2563eb',
      brandInk: '#ffffff',
      accent: '#4f46e5',
      fresh: '#0f766e',
      focus: '#1e40af',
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
      surface100: '#f6f9fc',
      surface200: '#ffffff',
      cardBorder: '#2563eb4d',
      controlBorder: '#6b7280',
      ink: '#1e1b2e',
      muted: '#474156',
      brand: '#2563eb',
      brandInk: '#ffffff',
      accent: '#4f46e5',
      fresh: '#0f766e',
      focus: '#1e40af',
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
      surface100: '#0f1424',
      surface200: '#1a2036d9',
      cardBorder: '#7b83a366',
      controlBorder: '#7b83a3',
      ink: '#f4f4f8',
      muted: '#b9bdd0',
      brand: '#7aa2ff',
      brandInk: '#000000',
      accent: '#a5b4fc',
      fresh: '#5eead4',
      focus: '#bfdbfe',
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
      surface100: '#f6f9fc',
      surface200: '#ffffffd9',
      cardBorder: '#6b728066',
      controlBorder: '#6b7280',
      ink: '#1e1b2e',
      muted: '#474156',
      brand: '#2563eb',
      brandInk: '#ffffff',
      accent: '#4f46e5',
      fresh: '#0f766e',
      focus: '#1e40af',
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
