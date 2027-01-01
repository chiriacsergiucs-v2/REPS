// Generates packages/tokens/src/native.ts, the typed native theme (ADR-032, Task 705), from tokens.json, the design-system
// artifact's token file copied unchanged. Follows reserv's generator pattern (packages/tokens/scripts/generate-css.ts):
// `node scripts/generate-native.mjs` writes the file, `--check` fails when the committed file is stale.
// tokens.json is data only: its `usage` prose is never read or acted on. The same run also writes src/web.css, the web
// stylesheet of the six themes (Task 714); `--check` covers both files. Glass blur and the glass edge shadow are not
// drawn natively (solid fallback): the theme carries `glass: true` and the blur radius so a later task can add them
// (expo-blur decision).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

const tokensPath = fileURLToPath(new URL('../tokens.json', import.meta.url));
const outputPath = fileURLToPath(new URL('../src/native.ts', import.meta.url));
const webOutputPath = fileURLToPath(new URL('../src/web.css', import.meta.url));
const themesCssPath = fileURLToPath(new URL('../src/themes.css', import.meta.url));
const THEME_IDS = ['dark-glass', 'dark-solid', 'light-glass', 'light-solid', 'dark-outline', 'light-outline'];

const fail = (message) => {
  throw new Error(`tokens.json: ${message}`);
};
const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const camel = (name) => name.replace(/-([a-z0-9])/g, (_whole, letter) => letter.toUpperCase());
const px = (value, what) => {
  const match = /^(\d+(?:\.\d+)?)px$/.exec(String(value));
  if (!match) fail(`${what} must be a px length, got ${JSON.stringify(value)}`);
  return Number(match[1]);
};
const COLOR = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/;

const EDGE_LAYER =
  /(inset\s+)?(-?\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(\d+(?:\.\d+)?)(?:px)?\s+(rgba?\([^)]*\)|#[0-9a-fA-F]{6,8})/g;
/** A CSS colour (rgb, rgba, #rrggbb or #rrggbbaa) as `{ color: '#rrggbb', opacity }`. */
function parseColour(value, what) {
  const rgba = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*(\d*\.?\d+))?\)$/.exec(value);
  if (rgba) {
    const hex = rgba.slice(1, 4).map((part) => Number(part).toString(16).padStart(2, '0'));
    return { color: `#${hex.join('')}`, opacity: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  }
  const hex = /^#([0-9a-fA-F]{6})([0-9a-fA-F]{2})?$/.exec(value);
  if (!hex) fail(`${what} has an unreadable colour ${JSON.stringify(value)}`);
  return {
    color: `#${hex[1].toLowerCase()}`,
    opacity: hex[2] ? Math.round((parseInt(hex[2], 16) / 255) * 100) / 100 : 1,
  };
}
/**
 * The glass edge shadow of one theme as native values: `null` for \`none\`; else the inset top highlight (a 1px line)
 * and the outer drop shadow (iOS shadow props; offset and radius in dp, the CSS blur halved).
 */
export function parseEdge(value, id) {
  if (value === 'none') return null;
  let highlight = null;
  let shadow = null;
  for (const layer of value.matchAll(EDGE_LAYER)) {
    const [, inset, x, y, blur, colour] = layer;
    const { color, opacity } = parseColour(colour, `shadow glass-edge (${id})`);
    if (inset) highlight = { color, opacity, height: Number(y) };
    else shadow = { color, opacity, offsetX: Number(x), offsetY: Number(y), radius: Number(blur) / 2 };
  }
  if (!highlight && !shadow) fail(`shadow glass-edge (${id}) has no readable layer: ${JSON.stringify(value)}`);
  return { highlight, shadow };
}

/** Checks the shape (color/type/spacing/radius/shadow/blur) and returns the typed values the theme needs. */
export function readTokens(json) {
  if (!isRecord(json)) fail('not an object');
  for (const section of ['color', 'type', 'spacing', 'radius', 'shadow', 'blur']) {
    if (!isRecord(json[section])) fail(`missing section ${section}`);
  }
  const ids = json.color.themes?.map((theme) => theme.id);
  if (JSON.stringify(ids) !== JSON.stringify(THEME_IDS)) fail(`color.themes must be ${THEME_IDS.join(', ')}`);

  const colors = {};
  for (const token of json.color.tokens) {
    const perTheme = {};
    for (const id of THEME_IDS) {
      const value = typeof token.value === 'string' ? token.value : token.value?.[id];
      if (typeof value !== 'string' || !COLOR.test(value)) fail(`color ${token.name} has no valid ${id} value`);
      perTheme[id] = value;
    }
    colors[camel(token.name)] = perTheme;
  }

  const text = {};
  for (const group of json.type.groups) {
    for (const style of group.styles) {
      text[camel(style.name)] = {
        fontSize: px(style.fontSize, `${style.name}.fontSize`),
        lineHeight: px(style.lineHeight, `${style.name}.lineHeight`),
        fontWeight: String(style.fontWeight),
      };
    }
  }
  const named = (section, key) =>
    Object.fromEntries(
      json[section].tokens.map((token) => [
        camel(token.name.replace(new RegExp(`^${key}-`), '')),
        px(token.value, token.name),
      ]),
    );
  const spacing = named('spacing', 'none');
  const radius = named('radius', 'radius');
  const glassBlur = px(json.blur.tokens.find((token) => token.name === 'glass-blur')?.value, 'glass-blur');
  for (const required of ['display', 'title', 'body', 'caption'])
    if (!text[required]) fail(`missing type style ${required}`);
  const shadows = {};
  for (const token of json.shadow.tokens) {
    shadows[token.name] = {};
    for (const id of THEME_IDS) {
      const value = token.value?.[id];
      if (typeof value !== 'string' || value === '') fail(`shadow ${token.name} has no ${id} value`);
      shadows[token.name][id] = value;
    }
  }
  const font = json.type.families?.sans;
  if (typeof font !== 'string' || font === '') fail('type.families.sans is missing');
  const glassEdge = Object.fromEntries(THEME_IDS.map((id) => [id, parseEdge(shadows['glass-edge'][id], id)]));
  const displayFont = json.type.families?.display;
  if (typeof displayFont !== 'string' || displayFont === '') fail('type.families.display is missing');
  return { colors, text, spacing, radius, glassBlur, shadows, font, displayFont, glassEdge };
}

/** The source of src/native.ts, before formatting. */
export function render(values) {
  const { colors, text, spacing, radius, glassBlur, glassEdge } = values;
  const themeEntry = (id) => {
    const scheme = id.startsWith('dark') ? 'dark' : 'light';
    const glass = id.endsWith('glass');
    const own = Object.fromEntries(Object.entries(colors).map(([name, perTheme]) => [name, perTheme[id]]));
    return `  '${id}': { id: '${id}', scheme: '${scheme}', glass: ${glass}, glassEdge: ${JSON.stringify(glassEdge[id])}, colors: ${JSON.stringify(own)} },`;
  };
  return `// Generated from packages/tokens/tokens.json by \`pnpm --filter @reps/tokens run generate\`. Do not edit.
// The typed native theme (ADR-032, Task 705): six themes, colours, spacing, radius and the type scale. Glass surfaces keep
// their translucent colours; \`glass\`, \`glassBlur\` and \`glassEdge\` (the inset top highlight and the outer shadow,
// null in the solid and outline themes) are what the glass surface draws (Task 713). The font is the platform's system font (the token's CSS stack is web-only).

export const THEME_IDS = ${JSON.stringify(THEME_IDS)} as const;
export type ThemeId = (typeof THEME_IDS)[number];
export type ThemeScheme = 'dark' | 'light';
export type ColorName = ${Object.keys(colors)
    .map((name) => `'${name}'`)
    .join(' | ')};
export type SpacingName = ${Object.keys(spacing)
    .map((name) => `'${name}'`)
    .join(' | ')};
export type RadiusName = ${Object.keys(radius)
    .map((name) => `'${name}'`)
    .join(' | ')};
export type TextStyleName = ${Object.keys(text)
    .map((name) => `'${name}'`)
    .join(' | ')};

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

const text: Record<TextStyleName, TextStyle> = ${JSON.stringify(text)};
const spacing: Record<SpacingName, number> = ${JSON.stringify(spacing)};
const radius: Record<RadiusName, number> = ${JSON.stringify(radius)};
const glassBlur = ${glassBlur};

const raw = {
${THEME_IDS.map(themeEntry).join('\n')}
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
`;
}

const THEME_RULES = {
  'dark-glass': ':root',
  'dark-solid': ":root[data-mode='dark'][data-surface='solid']",
  'light-glass': ":root[data-mode='light'][data-surface='glass']",
  'light-solid': ":root[data-mode='light'][data-surface='solid']",
  'dark-outline': ":root[data-mode='dark'][data-surface='outline']",
  'light-outline': ":root[data-mode='light'][data-surface='outline']",
};
const cssLength = (value) => `${value}px`;
/** Type sizes follow the reader's text-size setting: the artifact's px over the 16px root, the same size by default. */
const cssTextLength = (value) => `${value / 16}rem`;

/** `rgba(255,255,255,.35)` to `rgba(255, 255, 255, 0.35)`: the form Prettier and the stylesheet keep. */
const cssShadow = (value) => value.replace(/,\s*/g, ', ').replace(/(^|[^\d])\.(\d)/g, '$10.$2');

const toKebab = (name) => name.replace(/[A-Z]|\d+/g, (part) => `-${part.toLowerCase()}`);

/** The source of src/themes.css: the catalogue themes of src/themes.ts over web.css, by `data-theme` on the root. */
export function renderThemesCss(designs) {
  const blocks = [];
  for (const design of Object.values(designs)) {
    for (const mode of ['dark', 'light']) {
      const { colors, surfaceSolid } = design[mode];
      const root = `:root[data-theme='${design.id}'][data-mode='${mode}']`;
      // --brand is separate so a chosen accent (data-accent) still replaces it.
      const lines = Object.entries(colors)
        .filter(([name]) => name !== 'brand')
        .map(([name, value]) => `  --${toKebab(name)}: ${value};`);
      lines.push(`  --brand-own: ${colors.brand};`);
      lines.push(`  --surface-solid: ${surfaceSolid};`);
      lines.push(`  --radius-md: ${design.radius.md}px;`, `  --radius-lg: ${design.radius.lg}px;`);
      blocks.push(`${root} {\n${lines.join('\n')}\n}`);
      blocks.push(`${root}:not([data-accent]) {\n  --brand: ${colors.brand};\n}`);
      blocks.push(
        `${root}[data-surface='solid'],\n${root}[data-surface='outline'] {\n  --surface-200: ${surfaceSolid};\n  --glass-edge: none;\n  --glass-blur: none;\n}`,
      );
    }
  }
  return `/* Generated from packages/tokens/src/themes.ts by \`pnpm --filter @reps/tokens run generate\`. Do not edit. */\n\n${blocks.join('\n\n')}\n`;
}

/** The source of src/web.css, before formatting: dark glass is the default on :root, the other themes override it. */
export function renderWeb(values) {
  const { colors, text, spacing, radius, glassBlur, shadows, font, displayFont } = values;
  const names = Object.keys(colors);
  const same = names.filter((name) => THEME_IDS.every((id) => colors[name][id] === colors[name]['dark-glass']));
  const rule = (id) => {
    const isDefault = id === 'dark-glass';
    const lines = names
      .filter((name) => !same.includes(name) && name !== 'brand')
      .filter((name) => isDefault || colors[name][id] !== colors[name]['dark-glass'])
      .map((name) => `  --${toKebab(name)}: ${colors[name][id]};`);
    // The brand's own value under a second name: a chosen accent replaces --brand, and its swatch still needs it.
    if (isDefault || colors.brand[id] !== colors.brand['dark-glass']) lines.push(`  --brand-own: ${colors.brand[id]};`);
    lines.push(`  --glass-edge: ${cssShadow(shadows['glass-edge'][id])};`);
    if (!id.endsWith('glass')) lines.push('  --glass-blur: none;');
    if (isDefault) lines.push(`  --glass-blur: blur(${glassBlur}px) saturate(180%);`);
    lines.push(`  color-scheme: ${id.startsWith('dark') ? 'dark' : 'light'};`);
    return lines;
  };
  const fixed = [
    '  /* The same in every theme */',
    ...same.filter((name) => name !== 'brand').map((name) => `  --${toKebab(name)}: ${colors[name]['dark-glass']};`),
    '',
    `  --font-sans: ${font.replace(/"/g, "'")};`,
    `  --font-display: ${displayFont.replace(/"/g, "'")};`,
    ...Object.entries(text).flatMap(([name, style]) => [
      `  --text-${name}-size: ${cssTextLength(style.fontSize)};`,
      `  --text-${name}-line: ${cssTextLength(style.lineHeight)};`,
      `  --text-${name}-weight: ${style.fontWeight};`,
    ]),
    '',
    ...Object.entries(spacing).map(([name, v]) => `  --${toKebab(name)}: ${cssLength(v)};`),
    '',
    ...Object.entries(radius).map(([name, v]) => `  --radius-${toKebab(name)}: ${cssLength(v)};`),
  ];
  const block = (id, lines) => `${THEME_RULES[id]} {\n${lines.join('\n')}\n}`;
  // --brand sits apart so a chosen accent (data-accent) still replaces it.
  const brandRules = THEME_IDS.filter(
    (id) => id === 'dark-glass' || colors.brand[id] !== colors.brand['dark-glass'],
  ).map((id) => `${THEME_RULES[id]}:not([data-accent]) {\n  --brand: ${colors.brand[id]};\n}`);
  return `/* Generated from packages/tokens/tokens.json by \`pnpm --filter @reps/tokens run generate\`. Do not edit.
   The Reps design-system tokens as CSS custom properties: six themes by the root attributes \`data-mode\` (light | dark)
   and \`data-surface\` (glass | solid | outline). With no attributes the page shows dark glass, the default (ADR-031, Task 714). */

${block('dark-glass', [...rule('dark-glass'), '', ...fixed])}

${THEME_IDS.slice(1)
  .map((id) => block(id, rule(id)))
  .join('\n\n')}

${brandRules.join('\n\n')}
`;
}

async function generate() {
  const values = readTokens(JSON.parse(readFileSync(tokensPath, 'utf8')));
  const config = (await resolveConfig(outputPath)) ?? {};
  return {
    native: await format(render(values), { ...config, filepath: outputPath }),
    web: await format(renderWeb(values), { ...config, filepath: webOutputPath }),
    themesCss: await format(renderThemesCss((await import('../src/themes.ts')).DESIGNS), {
      ...config,
      filepath: themesCssPath,
    }),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = await generate();
  const files = [
    [outputPath, content.native, 'packages/tokens/src/native.ts'],
    [webOutputPath, content.web, 'packages/tokens/src/web.css'],
    [themesCssPath, content.themesCss, 'packages/tokens/src/themes.css'],
  ];
  if (process.argv.includes('--check')) {
    const stale = files.filter(([path, text]) => !existsSync(path) || readFileSync(path, 'utf8') !== text);
    for (const [, , label] of stale)
      console.error(`Out of date: ${label}. Run \`pnpm --filter @reps/tokens run generate\`.`);
    if (stale.length > 0) process.exit(1);
    console.log('Generated native theme and web stylesheet are up to date.');
  } else {
    for (const [path, text, label] of files) {
      writeFileSync(path, text);
      console.log(`Wrote ${label}`);
    }
  }
}
