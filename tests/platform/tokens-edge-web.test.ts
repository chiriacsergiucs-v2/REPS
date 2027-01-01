// Task 715 (D-729 catch-up for Tasks 713 and 714): the glass edge as native values (parseEdge), the glassEdge of the
// committed native theme, and the web stylesheet the generator writes (renderWeb) equals the committed web.css and
// carries the same values as tokens.json.
import { readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { describe, expect, test } from 'vitest';
import { parseEdge, readTokens, renderWeb } from '../../packages/tokens/scripts/generate-native.mjs';
import { themes } from '../../packages/tokens/src/native.ts';

const tokens = JSON.parse(readFileSync('packages/tokens/tokens.json', 'utf8'));
const webFile = 'packages/tokens/src/web.css';

describe('parseEdge', () => {
  test('P: the dark glass shadow is a 1px white highlight and an outer shadow with half the CSS blur', () => {
    expect(parseEdge('inset 0 1px 0 rgba(255,255,255,.35), 0 10px 30px rgba(0,0,0,.35)', 'dark-glass')).toEqual({
      highlight: { color: '#ffffff', opacity: 0.35, height: 1 },
      shadow: { color: '#000000', opacity: 0.35, offsetX: 0, offsetY: 10, radius: 15 },
    });
  });
  test('P: a hex highlight and an rgba shadow with a fractional alpha', () => {
    expect(parseEdge('inset 0 1px 0 #ffffff, 0 8px 24px rgba(60,60,90,.14)', 'light-glass')).toEqual({
      highlight: { color: '#ffffff', opacity: 1, height: 1 },
      shadow: { color: '#3c3c5a', opacity: 0.14, offsetX: 0, offsetY: 8, radius: 12 },
    });
  });
  test('P: none is no edge', () => {
    expect(parseEdge('none', 'dark-solid')).toBeNull();
  });
  test('N: a value with no readable layer is refused and names the theme', () => {
    expect(() => parseEdge('glow', 'dark-glass')).toThrow(/glass-edge \(dark-glass\)/);
  });
  test('N: a colour that is not hex or rgb is refused', () => {
    expect(() => parseEdge('0 10px 30px red', 'dark-glass')).toThrow();
  });
});

describe('the committed native theme', () => {
  test('P: the glass themes carry an edge, the solid themes carry none', () => {
    expect(themes['dark-glass'].glassEdge?.shadow?.radius).toBe(15);
    expect(themes['light-glass'].glassEdge?.highlight?.opacity).toBe(1);
    expect(themes['dark-solid'].glassEdge).toBeNull();
    expect(themes['light-solid'].glassEdge).toBeNull();
  });
});

describe('renderWeb', () => {
  test('P: the committed web.css equals the generator output for the committed tokens', async () => {
    const config = (await resolveConfig(webFile)) ?? {};
    const expected = await format(renderWeb(readTokens(tokens)), { ...config, filepath: webFile });
    expect(readFileSync(webFile, 'utf8')).toBe(expected);
  });
  test('P: dark glass is the default on :root and the other five themes override it by attribute', () => {
    const css = readFileSync(webFile, 'utf8');
    expect(css).toMatch(/^:root \{/m);
    for (const selector of [
      ":root[data-mode='dark'][data-surface='solid']",
      ":root[data-mode='light'][data-surface='glass']",
      ":root[data-mode='light'][data-surface='solid']",
      ":root[data-mode='dark'][data-surface='outline']",
      ":root[data-mode='light'][data-surface='outline']",
    ])
      expect(css).toContain(selector);
  });
  test('P: the colours that no theme changes sit once on :root, and a theme lists only what it changes', () => {
    const css = readFileSync(webFile, 'utf8');
    // --brand sits only in the rules a chosen accent switches off, one for dark and one per light theme.
    expect(css.match(/--brand: /g)).toHaveLength(4);
    expect(css.match(/:not\(\[data-accent\]\) \{\s*--brand: /g)).toHaveLength(4);
    const darkSolid = /:root\[data-mode='dark'\]\[data-surface='solid'\] \{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(darkSolid).toContain('--surface-200: #1a2036');
    expect(darkSolid).not.toContain('--brand');
    expect(darkSolid).toContain('--glass-blur: none');
  });
  test('P: the type, space and radius tokens are written in kebab case', () => {
    const css = readFileSync(webFile, 'utf8');
    for (const name of [
      '--text-display-size: 2.125rem',
      '--space-4: 16px',
      '--radius-pill: 999px',
      '--card-border: #ffffff2e',
      "--font-sans: 'Inter Variable'",
      "--font-display: 'Plus Jakarta Sans Variable'",
    ])
      expect(css).toContain(name);
  });
});
