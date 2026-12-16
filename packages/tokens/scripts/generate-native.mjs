// Generates packages/tokens/src/native.ts, the typed native theme (ADR-032, Task 705), from tokens.json, the design-system
// artifact's token file copied unchanged. Follows reserv's generator pattern (packages/tokens/scripts/generate-css.ts):
// `node scripts/generate-native.mjs` writes the file, `--check` fails when the committed file is stale.
// tokens.json is data only: its `usage` prose is never read or acted on. The web has no stylesheet yet (follow-up task),
// so no CSS is generated. Glass blur and the glass edge shadow are not drawn natively (solid fallback): the theme carries
// `glass: true` and the blur radius so a later task can add them (expo-blur decision).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

const tokensPath = fileURLToPath(new URL('../tokens.json', import.meta.url));
const outputPath = fileURLToPath(new URL('../src/native.ts', import.meta.url));
const THEME_IDS = ['dark-glass', 'dark-solid', 'light-glass', 'light-solid'];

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
  return { colors, text, spacing, radius, glassBlur };
}

/** The source of src/native.ts, before formatting. */
export function render(values) {
  const { colors, text, spacing, radius, glassBlur } = values;
  const themeEntry = (id) => {
    const scheme = id.startsWith('dark') ? 'dark' : 'light';
    const glass = id.endsWith('glass');
    const own = Object.fromEntries(Object.entries(colors).map(([name, perTheme]) => [name, perTheme[id]]));
    return `  '${id}': { id: '${id}', scheme: '${scheme}', glass: ${glass}, colors: ${JSON.stringify(own)} },`;
  };
  return `// Generated from packages/tokens/tokens.json by \`pnpm --filter @ritm/tokens run generate\`. Do not edit.
// The typed native theme (ADR-032, Task 705): four themes, colours, spacing, radius and the type scale. Glass surfaces keep
// their translucent colours but draw no blur and no edge shadow natively (solid fallback); \`glass\` and \`glassBlur\` are
// there for the native blur follow-up. The font is the platform's system font (the token's CSS stack is web-only).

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

const text: Record<TextStyleName, TextStyle> = ${JSON.stringify(text)};
const spacing: Record<SpacingName, number> = ${JSON.stringify(spacing)};
const radius: Record<RadiusName, number> = ${JSON.stringify(radius)};
const glassBlur = ${glassBlur};

const raw = {
${THEME_IDS.map(themeEntry).join('\n')}
} as const;

export const themes: Record<ThemeId, NativeTheme> = Object.fromEntries(
  THEME_IDS.map((id) => [id, { ...raw[id], text, spacing, radius, glassBlur }]),
) as Record<ThemeId, NativeTheme>;

/** The default theme: dark glass. */
export const DEFAULT_THEME_ID: ThemeId = 'dark-glass';
`;
}

async function generate() {
  const values = readTokens(JSON.parse(readFileSync(tokensPath, 'utf8')));
  const config = (await resolveConfig(outputPath)) ?? {};
  return format(render(values), { ...config, filepath: outputPath });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const content = await generate();
  if (process.argv.includes('--check')) {
    if (!existsSync(outputPath) || readFileSync(outputPath, 'utf8') !== content) {
      console.error('Out of date: packages/tokens/src/native.ts. Run `pnpm --filter @ritm/tokens run generate`.');
      process.exit(1);
    }
    console.log('Generated native theme is up to date.');
  } else {
    writeFileSync(outputPath, content);
    console.log('Wrote packages/tokens/src/native.ts');
  }
}
