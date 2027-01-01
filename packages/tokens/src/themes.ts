// The two Watercolor designs (ADR-062). `barbat`, the default, is the token theme itself (web.css and native.ts, from
// tokens.json); `femeie` is the only design laid over it. One source for both apps: `scripts/generate-native.mjs` writes
// `themes.css` for the web from this file, and the Expo app lays the same values over its native theme.
// `tests/shared/theme-contrast.test.ts` checks every pair.
import type { ColorName, NativeTheme } from './native.ts';

export const DESIGN_IDS = ['barbat', 'femeie'] as const;
export type DesignId = (typeof DESIGN_IDS)[number];
export type CatalogueDesignId = Exclude<DesignId, 'barbat'>;

export type DesignMode = {
  readonly colors: Readonly<Record<ColorName, string>>;
  /** The opaque card fill of the solid surface, also the fallback without blur or with reduced transparency. */
  readonly surfaceSolid: string;
};

export type Design = {
  readonly id: CatalogueDesignId;
  readonly radius: { readonly md: number; readonly lg: number };
  readonly light: DesignMode;
  readonly dark: DesignMode;
};

const LIGHT_STATUS = { ok: '#2f6b00', warn: '#7a4f00', error: '#b3002b' } as const;
const DARK_STATUS = { ok: '#92e82a', warn: '#ffb340', error: '#ff8ca3' } as const;

export const DESIGNS: Readonly<Record<CatalogueDesignId, Design>> = {
  femeie: {
    id: 'femeie',
    radius: { md: 20, lg: 28 },
    light: {
      surfaceSolid: '#ffffff',
      colors: {
        ...LIGHT_STATUS,
        surface100: '#fdf9fb',
        surface200: '#ffffffb8',
        cardBorder: '#be123c1f',
        controlBorder: '#6b7280',
        ink: '#1e1b2e',
        muted: '#474156',
        brand: '#be123c',
        brandInk: '#ffffff',
        accent: '#7e22ce',
        fresh: '#047857',
        focus: '#9f1239',
      },
    },
    dark: {
      surfaceSolid: '#2a1a24',
      colors: {
        ...DARK_STATUS,
        surface100: '#1c1018',
        surface200: '#ffffff12',
        cardBorder: '#fb71852e',
        controlBorder: '#9b8292',
        ink: '#f8f2f6',
        muted: '#cdbbc6',
        brand: '#fb7185',
        brandInk: '#000000',
        accent: '#d8b4fe',
        fresh: '#6ee7b7',
        focus: '#fecdd3',
      },
    },
  },
};

const isDesignId = (value: unknown): value is DesignId => (DESIGN_IDS as readonly unknown[]).includes(value);

/** A design id from stored or imported text; `null` for anything else, the removed designs included. */
export function parseDesignId(value: unknown): DesignId | null {
  return isDesignId(value) ? value : null;
}

/** The native theme with a design's colours and radii over it; `barbat` is the theme unchanged. */
export function applyDesign(base: NativeTheme, id: DesignId): NativeTheme {
  if (id === 'barbat') return base;
  const design = DESIGNS[id];
  const mode = design[base.scheme];
  return {
    ...base,
    colors: { ...mode.colors, surface200: base.glass ? mode.colors.surface200 : mode.surfaceSolid },
    // The outline surface keeps its own shapes under every design (ADR-055).
    radius: base.id.endsWith('outline') ? base.radius : { ...base.radius, md: design.radius.md, lg: design.radius.lg },
  };
}
