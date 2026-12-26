// The three catalogue themes (owner request 2026-12-25, ADR-053), beside the design-system artifact's own look (`reps`,
// the four themes of web.css and native.ts). One source for both apps: `scripts/generate-native.mjs` writes
// `themes.css` for the web from this file, and the Expo app lays the same values over its native theme. Hex primaries,
// backgrounds and radii are the catalogue's; a colour that failed contrast as text or as a control was derived here and
// the catalogue value stays as decoration (`accent`, `fresh`). `tests/shared/theme-contrast.test.ts` checks all six.
import type { ColorName, NativeTheme } from './native.ts';

export const DESIGN_IDS = ['reps', 'quiet-luxury', 'liquid-glass', 'dark-titanium'] as const;
export type DesignId = (typeof DESIGN_IDS)[number];
export type CatalogueDesignId = Exclude<DesignId, 'reps'>;

export type DesignMode = {
  readonly colors: Readonly<Record<ColorName, string>>;
  /** The opaque card fill of the solid surface, also the fallback without blur or with reduced transparency. */
  readonly surfaceSolid: string;
};

export type Design = {
  readonly id: CatalogueDesignId;
  /** The visual catalogue's identifier, accepted when a configuration is imported. */
  readonly catalogueId: string;
  readonly radius: { readonly md: number; readonly lg: number };
  readonly light: DesignMode;
  readonly dark: DesignMode;
};

const LIGHT_STATUS = { ok: '#2f6b00', warn: '#7a4f00', error: '#b3002b' } as const;
const DARK_STATUS = { ok: '#92e82a', warn: '#ffb340', error: '#ff8ca3' } as const;

export const DESIGNS: Readonly<Record<CatalogueDesignId, Design>> = {
  'quiet-luxury': {
    id: 'quiet-luxury',
    catalogueId: 'original-14-0',
    radius: { md: 9, lg: 9 },
    light: {
      surfaceSolid: '#fcf9f5',
      colors: {
        ...LIGHT_STATUS,
        surface100: '#f5eee4',
        surface200: '#ffffffad',
        cardBorder: '#a4816959',
        controlBorder: '#7d6a5c',
        ink: '#17202b',
        muted: '#565f69',
        brand: '#a48169',
        brandInk: '#000000',
        accent: '#8a6851',
        fresh: '#5c706b',
        focus: '#6f5140',
      },
    },
    dark: {
      surfaceSolid: '#312d29',
      colors: {
        ...DARK_STATUS,
        surface100: '#27231f',
        surface200: '#ffffff0b',
        cardBorder: '#a4816959',
        controlBorder: '#9a8a7d',
        ink: '#f4f4f5',
        muted: '#b0b7bc',
        brand: '#a48169',
        brandInk: '#000000',
        accent: '#c3a188',
        fresh: '#9db0ab',
        focus: '#d0b097',
      },
    },
  },
  'liquid-glass': {
    id: 'liquid-glass',
    catalogueId: 'original-20-0',
    radius: { md: 16, lg: 24 },
    light: {
      surfaceSolid: '#f7fbfd',
      colors: {
        ...LIGHT_STATUS,
        surface100: '#ebf3fa',
        surface200: '#ffffff6b',
        cardBorder: '#00000018',
        controlBorder: '#5f7186',
        ink: '#17202b',
        muted: '#4d5763',
        brand: '#4380d6',
        brandInk: '#000000',
        accent: '#2a63b4',
        fresh: '#1f7486',
        focus: '#1d4f94',
      },
    },
    dark: {
      surfaceSolid: '#213a5c',
      colors: {
        ...DARK_STATUS,
        surface100: '#162c4a',
        surface200: '#ffffff12',
        cardBorder: '#ffffff24',
        controlBorder: '#8ea3bd',
        ink: '#f4f4f5',
        muted: '#c3cdd8',
        brand: '#6b9ee4',
        brandInk: '#000000',
        accent: '#8cc4ff',
        fresh: '#77c9db',
        focus: '#a8d3ff',
      },
    },
  },
  'dark-titanium': {
    id: 'dark-titanium',
    catalogueId: 'new-67',
    radius: { md: 8, lg: 10 },
    light: {
      surfaceSolid: '#f8f9fb',
      colors: {
        ...LIGHT_STATUS,
        surface100: '#edf0f3',
        surface200: '#f8f9fbcc',
        cardBorder: '#818b9766',
        controlBorder: '#626b77',
        ink: '#17202b',
        muted: '#525c68',
        brand: '#2f353d',
        brandInk: '#ffffff',
        accent: '#4a5360',
        fresh: '#626b77',
        focus: '#2f353d',
      },
    },
    dark: {
      surfaceSolid: '#1f2329',
      colors: {
        ...DARK_STATUS,
        surface100: '#14171c',
        surface200: '#ffffff0b',
        cardBorder: '#ffffff24',
        controlBorder: '#818b97',
        ink: '#f4f4f5',
        muted: '#b0b7bc',
        brand: '#c1c7cc',
        brandInk: '#000000',
        accent: '#c1c7cc',
        fresh: '#818b97',
        focus: '#e3e7ea',
      },
    },
  },
};

const isDesignId = (value: unknown): value is DesignId => (DESIGN_IDS as readonly unknown[]).includes(value);

/** A design id from stored or imported text, the catalogue's own ids included; `null` for anything else. */
export function parseDesignId(value: unknown): DesignId | null {
  if (isDesignId(value)) return value;
  return Object.values(DESIGNS).find((design) => design.catalogueId === value)?.id ?? null;
}

/** The native theme with a design's colours and radii over it; `reps` is the theme unchanged. */
export function applyDesign(base: NativeTheme, id: DesignId): NativeTheme {
  if (id === 'reps') return base;
  const design = DESIGNS[id];
  const mode = design[base.scheme];
  return {
    ...base,
    colors: { ...mode.colors, surface200: base.glass ? mode.colors.surface200 : mode.surfaceSolid },
    // The outline surface keeps its own shapes under every design (ADR-055).
    radius: base.id.endsWith('outline') ? base.radius : { ...base.radius, md: design.radius.md, lg: design.radius.lg },
  };
}
