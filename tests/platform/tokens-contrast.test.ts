// Task 893 (WCAG 2.1 contrast): focus is 3:1 on both surfaces and ok, warn and error are 4.5:1 on the page surface, in
// each of the four themes of tokens.json. Audit rows L-12..L-49: text (ink, muted, text on brand) is 4.5:1 and the
// control border 3:1 on the page surface and on a card.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

type Token = { name: string; value: string | Record<string, string> };
const tokens = JSON.parse(readFileSync('packages/tokens/tokens.json', 'utf8')) as {
  color: { themes: { id: string }[]; tokens: Token[] };
};
const themes = tokens.color.themes.map((t) => t.id);

type Rgba = [number, number, number, number];
function colour(name: string, theme: string): Rgba {
  const value = tokens.color.tokens.find((t) => t.name === name)?.value;
  const hex = typeof value === 'string' ? value : value?.[theme];
  if (!hex) throw new Error(`no ${name} for ${theme}`);
  const part = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return [part(0), part(1), part(2), hex.length === 9 ? part(3) / 255 : 1];
}
/** A translucent glass surface is composited over the page surface. */
const over = (top: Rgba, base: Rgba): Rgba => [
  top[0] * top[3] + base[0] * (1 - top[3]),
  top[1] * top[3] + base[1] * (1 - top[3]),
  top[2] * top[3] + base[2] * (1 - top[3]),
  1,
];
function luminance([r, g, b]: Rgba): number {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('token contrast', () => {
  test('there are four themes', () => expect(themes).toHaveLength(4));

  test.each(themes)('%s: focus is 3:1 or more on surface-100 and surface-200', (theme) => {
    const page = colour('surface-100', theme);
    expect(ratio(colour('focus', theme), page)).toBeGreaterThanOrEqual(3);
    expect(ratio(colour('focus', theme), over(colour('surface-200', theme), page))).toBeGreaterThanOrEqual(3);
  });

  test.each(themes)('%s: ok, warn and error are 4.5:1 or more on surface-100', (theme) => {
    for (const name of ['ok', 'warn', 'error']) {
      expect(ratio(colour(name, theme), colour('surface-100', theme)), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  const surfaces = (theme: string): [string, Rgba][] => {
    const page = colour('surface-100', theme);
    return [
      ['surface-100', page],
      ['surface-200', over(colour('surface-200', theme), page)],
    ];
  };

  test.each(themes)('%s: ink and muted text are 4.5:1 or more on surface-100 and surface-200', (theme) => {
    for (const name of ['ink', 'muted']) {
      for (const [surface, background] of surfaces(theme)) {
        const text = over(colour(name, theme), background); // muted is translucent in dark glass
        expect(ratio(text, background), `${name} on ${surface}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test.each(themes)('%s: control-border is 3:1 or more against surface-100 and surface-200', (theme) => {
    for (const [surface, background] of surfaces(theme)) {
      expect(ratio(colour('control-border', theme), background), surface).toBeGreaterThanOrEqual(3);
    }
  });

  test.each(themes)('%s: brand-ink text on brand is 4.5:1 or more', (theme) => {
    expect(ratio(colour('brand-ink', theme), colour('brand', theme))).toBeGreaterThanOrEqual(4.5);
  });
});
