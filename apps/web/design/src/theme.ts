import { chartColors } from './charts.ts';
import { REPS_FONT, SURFACES, type Surface, repsColors, repsRadius, repsShadow } from './reps-theme.ts';
export { SURFACES, type Surface };
export const GROUPS = ['color', 'radius', 'font', 'shadow', 'spacing', 'type', 'border'] as const;
export type Group = (typeof GROUPS)[number];
export type Seeds = Record<Group, number>;
export type Mode = 'light' | 'dark';
export type Tokens = Record<string, string>;
export type Scope = 'light' | 'dark' | 'shared';
export type Edits = Record<Scope, Tokens>;
export const noEdits = (): Edits => ({ light: {}, dark: {}, shared: {} });

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hex = (h: number, s: number, l: number) => {
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};
const lum = (c: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: string, b: string) => {
  const [x = 0, y = 0] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** Move lightness away from the backgrounds until every one of them reaches the ratio. */
const readable = (h: number, s: number, l: number, on: string[], dark: boolean, min = 4.5) => {
  let c = hex(h, s, l);
  while (on.some((bg) => contrast(c, bg) < min) && l > 0 && l < 1) {
    l = Math.min(1, Math.max(0, l + (dark ? 0.01 : -0.01)));
    c = hex(h, s, l);
  }
  return c;
};
const onColor = (bg: string) => (contrast('#ffffff', bg) >= contrast('#0a0a0a', bg) ? '#ffffff' : '#0a0a0a');

// Appended after the other colors and drawing no random numbers, so existing seeds and saved edits keep their meaning.
function extras(h: number, tint: number, primary: string, d: boolean, background: string, card: string): Tokens {
  const sidebar = hex(h, tint, d ? 0.09 : 0.97),
    text = hex(h, tint, d ? 0.96 : 0.08);
  // chart marks are graphics, so 3:1 against the surfaces they sit on
  const charts = chartColors(
    primary,
    d ? 'dark' : 'light',
    (c) => contrast(c, background) >= 3 && contrast(c, card) >= 3,
  ).map((c, i) => [`chart-${i + 1}`, c]);
  return {
    sidebar,
    'sidebar-foreground': text,
    'sidebar-primary': primary,
    'sidebar-primary-foreground': onColor(primary),
    'sidebar-accent': hex(h, tint * 1.5, d ? 0.18 : 0.92),
    'sidebar-accent-foreground': text,
    'sidebar-border': hex(h, tint, d ? 0.22 : 0.88),
    'sidebar-ring': primary,
    ...Object.fromEntries(charts),
  };
}

// Random seeds stay below 36^5. The values from there up mean "as Reps looks today", so presets travel in seed codes,
// and locking a group keeps the Reps value of that group.
const PRESET = 36 ** 5;
const preset = (seed: number): Surface | undefined => SURFACES[seed - PRESET];
export const repsSeeds = (surface: Surface) =>
  Object.fromEntries(GROUPS.map((g) => [g, PRESET + SURFACES.indexOf(surface)])) as Seeds;

export function colors(seed: number, mode: Mode): Tokens {
  const today = preset(seed);
  if (today) return repsColors(today, mode);
  const r = rng(seed);
  const h = Math.floor(r() * 360),
    accentShift = [0, 30, -30, 180][Math.floor(r() * 4)] ?? 0;
  const sat = 0.45 + r() * 0.45,
    tint = 0.04 + r() * 0.18,
    pl = 0.35 + r() * 0.25;
  const d = mode === 'dark';
  const background = hex(h, tint, d ? 0.06 : 0.99);
  const card = hex(h, tint, d ? 0.09 : 1);
  const muted = hex(h, tint, d ? 0.15 : 0.95);
  const secondary = hex(h, tint * 1.5, d ? 0.18 : 0.93);
  const accent = hex((h + accentShift + 360) % 360, tint * 2, d ? 0.19 : 0.92);
  const foreground = hex(h, tint, d ? 0.96 : 0.08);
  const primary = readable(h, sat, d ? Math.max(pl, 0.6) : pl, [background, card], d);
  const border = hex(h, tint, d ? 0.22 : 0.88);
  return {
    background,
    foreground,
    card,
    'card-foreground': foreground,
    popover: card,
    'popover-foreground': foreground,
    primary,
    'primary-foreground': onColor(primary),
    secondary,
    'secondary-foreground': foreground,
    muted,
    'muted-foreground': readable(h, tint, d ? 0.65 : 0.45, [background, card, muted], d),
    accent,
    'accent-foreground': foreground,
    destructive: d ? '#ef4444' : '#dc2626',
    border,
    input: hex(h, tint, d ? 0.26 : 0.84),
    ring: primary,
    ...extras(h, tint, primary, d, background, card),
  };
}

const RADII = ['0rem', '0.25rem', '0.45rem', '0.625rem', '0.875rem', '1.25rem'] as const;
export const FONTS = [
  ['System', 'ui-sans-serif, system-ui, sans-serif'],
  ['Humanist', 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, sans-serif'],
  ['Geometric', 'Avenir, Montserrat, Corbel, "URW Gothic", sans-serif'],
  ['Serif', 'Charter, "Bitstream Charter", Cambria, Georgia, serif'],
  ['Rounded', 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, system-ui'],
  ['Mono', 'ui-monospace, "Cascadia Code", Menlo, Consolas, monospace'],
] as const;
const SHADOWS = [
  ['Flat', ['0 0 #0000', '0 0 #0000', '0 0 #0000']],
  ['Soft', ['0 1px 2px rgb(0 0 0 / .05)', '0 1px 3px rgb(0 0 0 / .1)', '0 10px 25px rgb(0 0 0 / .15)']],
  ['Deep', ['0 2px 4px rgb(0 0 0 / .15)', '0 6px 16px rgb(0 0 0 / .18)', '0 20px 45px rgb(0 0 0 / .3)']],
  ['Hard', ['2px 2px 0 rgb(0 0 0 / .8)', '4px 4px 0 rgb(0 0 0 / .8)', '8px 8px 0 rgb(0 0 0 / .8)']],
] as const;
type List = readonly [unknown, ...unknown[]];
const pick = <L extends List>(list: L, seed: number): L[number] =>
  list[Math.floor(rng(seed)() * list.length)] ?? list[0];

// Seed 0 means "leave at the default", so seeds made before these groups existed look the same.
const SPACING = [
  ['Default', '0.25rem'],
  ['Tight', '0.22rem'],
  ['Roomy', '0.275rem'],
  ['Airy', '0.3rem'],
] as const;
const SCALES = [
  ['Default', 1],
  ['Compact', 0.75],
  ['Large', 1.3],
  ['Display', 1.6],
] as const;
const BORDERS = ['1px', '1.5px', '2px', '3px'] as const;
const orDefault = <L extends List>(list: L, seed: number): L[number] => (seed === 0 ? list[0] : pick(list, seed));
const HEADINGS = { lg: 1.125, xl: 1.25, '2xl': 1.5, '3xl': 1.875 };

/** Numeric tokens a person can edit: name, unit, min, max, step. */
export const NUMBERS = [
  ['radius', 'rem', 0, 2, 0.025],
  ['spacing', 'rem', 0.18, 0.35, 0.005],
  ['border-width', 'px', 0, 4, 0.5],
] as const;
export const COLOR_NAMES = Object.keys(colors(1, 'light'));
export const groupOf = (name: string): Group =>
  name === 'radius' ? 'radius' : name === 'spacing' ? 'spacing' : name === 'border-width' ? 'border' : 'color';

const withEdits = (generated: Tokens, edits: Tokens) => {
  const out = { ...generated, ...edits };
  for (const n of ['primary', 'destructive'])
    if (edits[n] && !edits[`${n}-foreground`] && `${n}-foreground` in out)
      out[`${n}-foreground`] = onColor(out[n] ?? '');
  if (edits.primary && !edits.ring) out.ring = edits.primary;
  if (edits.primary) {
    // the sidebar follows the main color until its own token is edited
    for (const n of ['sidebar-primary', 'sidebar-ring']) if (n in out && !edits[n]) out[n] = edits.primary;
    if (!edits['sidebar-primary-foreground'] && 'sidebar-primary' in out)
      out['sidebar-primary-foreground'] = onColor(out['sidebar-primary'] ?? '');
  }
  return out;
};
export function theme(seeds: Seeds, mode: Mode, edits: Edits = noEdits()) {
  const fontSet = preset(seeds.font),
    shadowSet = preset(seeds.shadow),
    radiusSet = preset(seeds.radius);
  const font = fontSet ? (['Reps', REPS_FONT] as const) : pick(FONTS, seeds.font);
  const shadow = shadowSet
    ? ([`Reps ${shadowSet}`, ['0 0 #0000', repsShadow(shadowSet, mode), repsShadow(shadowSet, mode)]] as const)
    : pick(SHADOWS, seeds.shadow);
  const spacing = preset(seeds.spacing) ? (['Reps', '0.25rem'] as const) : orDefault(SPACING, seeds.spacing);
  const scale = preset(seeds.type) ? (['Reps', 1] as const) : orDefault(SCALES, seeds.type);
  const shared: Tokens = {
    ...(radiusSet
      ? repsRadius(radiusSet)
      : {
          radius: pick(RADII, seeds.radius),
          'radius-card': 'calc(var(--radius) * 1.4)',
          'radius-control': 'calc(var(--radius) * 0.8)',
          'radius-input': 'calc(var(--radius) * 0.8)',
        }),
    'font-sans': font[1],
    'ds-shadow-xs': shadow[1][0],
    'ds-shadow-sm': shadow[1][1],
    'ds-shadow-lg': shadow[1][2],
    spacing: spacing[1],
    'border-width': preset(seeds.border) ? '1px' : orDefault(BORDERS, seeds.border),
    ...Object.fromEntries(Object.entries(HEADINGS).map(([k, v]) => [`text-${k}`, `${+(v ** scale[1]).toFixed(3)}rem`])),
    // Reps "title" and "display" sizes
    ...(preset(seeds.type) ? { 'text-2xl': '1.875rem', 'text-3xl': '2.125rem' } : {}),
  };
  return {
    colors: withEdits(colors(seeds.color, mode), edits[mode]),
    shared: withEdits(shared, edits.shared),
    fontName: font[0],
    shadowName: shadow[0],
    spacingName: spacing[0],
    scaleName: scale[0],
  };
}

const PAIRS = [
  ['foreground', 'background'],
  ['card-foreground', 'card'],
  ['popover-foreground', 'popover'],
  ['primary-foreground', 'primary'],
  ['secondary-foreground', 'secondary'],
  ['accent-foreground', 'accent'],
  ['muted-foreground', 'background'],
  ['muted-foreground', 'card'],
  ['muted-foreground', 'muted'],
  ['primary', 'background'],
  ['sidebar-foreground', 'sidebar'],
  ['sidebar-primary-foreground', 'sidebar-primary'],
  ['sidebar-accent-foreground', 'sidebar-accent'],
] as const;
export const lowContrast = (c: Tokens) =>
  PAIRS.filter(([a, b]) => contrast(c[a] ?? '', c[b] ?? '') < 4.5).map(
    ([a, b]) => `${a} / ${b} ${contrast(c[a] ?? '', c[b] ?? '').toFixed(1)}:1`,
  );

// Code = one part per group, then one part per edit: <scope><token index>x<value>.
const SCOPES: Scope[] = ['light', 'dark', 'shared'];
export const encode = (s: Seeds, e: Edits = noEdits()) =>
  [
    ...GROUPS.map((g) => s[g].toString(36)),
    ...SCOPES.flatMap((scope) =>
      Object.entries(e[scope]).map(([name, v]) =>
        scope === 'shared'
          ? `s${NUMBERS.findIndex((n) => n[0] === name)}x${Math.round(parseFloat(v) * 1000)}`
          : `${scope[0]}${COLOR_NAMES.indexOf(name)}x${v.slice(1)}`,
      ),
    ),
  ].join('-');
export function decode(code: string): { seeds: Seeds; edits: Edits } | null {
  const parts = code.trim().toLowerCase().split('-');
  // a code is 4 parts (old) or 7, followed by edits
  const count = parts.length >= GROUPS.length ? GROUPS.length : 4;
  const base = parts.slice(0, count);
  if (base.length !== count || !base.every((p) => /^[0-9a-z]{1,6}$/.test(p))) return null;
  const seeds = Object.fromEntries(GROUPS.map((g, i) => [g, parseInt(base[i] ?? '0', 36)])) as Seeds;
  const edits = noEdits();
  for (const p of parts.slice(base.length)) {
    const m = /^([lds])(\d+)x([0-9a-f]+)$/.exec(p);
    if (!m) return null;
    const i = Number(m[2]);
    const value = m[3];
    if (m[1] === 's') {
      const n = NUMBERS[i];
      if (!n || !value || !/^\d+$/.test(value)) return null;
      edits.shared[n[0]] = `${Math.min(n[3], Math.max(n[2], Number(value) / 1000))}${n[1]}`;
    } else {
      const color = COLOR_NAMES[i];
      if (!color || !value || value.length !== 6) return null;
      edits[m[1] === 'l' ? 'light' : 'dark'][color] = `#${value}`;
    }
  }
  return { seeds, edits };
}
export const newSeed = () => 1 + Math.floor(Math.random() * (36 ** 5 - 1));

const block = (sel: string, t: Tokens) =>
  `${sel} {\n${Object.entries(t)
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n')}\n}`;
// Stock shadcn styles differ: some hardcode the font, and draw cards and dialogs with a ring. These blocks override both.
const OVERRIDES = `@theme inline {
  --font-sans: var(--ds-font-sans);
  --font-heading: var(--ds-font-sans);
  --default-border-width: var(--border-width);
  --shadow-xs: var(--ds-shadow-xs);
  --shadow-sm: var(--ds-shadow-sm);
  --shadow-lg: var(--ds-shadow-lg);
}

@layer utilities {
  [data-slot="card"] { @apply border shadow-sm ring-0; border-radius: var(--radius-card); }
  [data-slot="button"] { border-radius: var(--radius-control); }
  [data-slot="input"] { border-radius: var(--radius-input); }
  [data-slot="dialog-content"] { @apply border shadow-lg ring-0; }
  [data-slot="input"], [data-slot="button"][data-variant="outline"], [data-slot="button"].border-border { @apply shadow-xs; }
}
`;
export function exportCss(seeds: Seeds, edits: Edits = noEdits()) {
  const light = theme(seeds, 'light', edits),
    dark = theme(seeds, 'dark', edits);
  const root = { ...light.colors, ...light.shared, 'ds-font-sans': light.shared['font-sans'] ?? '' };
  return `/* seed ${encode(seeds, edits)}. Append to the end of your global CSS. */\n${block(':root', root)}\n\n${block('.dark', { ...dark.colors, ...Object.fromEntries(Object.entries(dark.shared).filter(([k, v]) => light.shared[k] !== v)) })}\n\n${OVERRIDES}`;
}
export const exportJson = (seeds: Seeds, edits: Edits = noEdits()) =>
  JSON.stringify(
    {
      seed: encode(seeds, edits),
      light: theme(seeds, 'light', edits).colors,
      dark: theme(seeds, 'dark', edits).colors,
      ...theme(seeds, 'light', edits).shared,
    },
    null,
    2,
  );
