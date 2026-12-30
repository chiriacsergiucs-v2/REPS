// The offered accents (Task 228, F-124): each replaces the brand colour with another design-system token, so what is drawn
// with the brand keeps 4.5:1 in all four themes (T-197): brand ink on the accent fill, and ink on the 18% accent wash
// (--brand-tint) over the page and over a card. No colour is written by hand (T-198) and the dots are 44px (T-196).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { ACCENTS } from '@reps/shared/appearance';
import { THEME_IDS, themes } from '../../../packages/tokens/src/native.ts';
import { applyDesign } from '../../../packages/tokens/src/themes.ts';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

type Rgba = [number, number, number, number];
const rgba = (hex: string): Rgba => {
  const at = (i: number) => parseInt(hex.slice(i, i + 2), 16);
  return [at(1), at(3), at(5), hex.length === 9 ? at(7) / 255 : 1];
};
const over = ([r, g, b, a]: Rgba, under: Rgba): Rgba => [
  r * a + under[0] * (1 - a),
  g * a + under[1] * (1 - a),
  b * a + under[2] * (1 - a),
  1,
];
const luminance = (c: Rgba) => {
  const [r, g, b] = [c[0], c[1], c[2]].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: Rgba, b: Rgba) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe.each(THEME_IDS)('accent contrast in %s', (id) => {
  const { colors } = themes[id];
  const page = rgba(colors.surface100);
  const card = over(rgba(colors.surface200), page);

  test.each(ACCENTS)('%s keeps 4.5:1 for brand ink on the fill and for ink on the wash', (accent) => {
    const [r, g, b] = rgba(colors[accent]);
    expect(contrast(rgba(colors.brandInk), rgba(colors[accent]))).toBeGreaterThanOrEqual(4.5);
    for (const ground of [page, card]) {
      const wash = over([r, g, b, 0.18], ground);
      expect(contrast(over(rgba(colors.ink), wash), wash)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

test('the overrides point at tokens only and the dots keep the pointer target', () => {
  const overrides = read('apps/web/src/ui-kit/tokens.css');
  expect(overrides).toMatch(/:root\[data-accent='accent'\]\s*\{\s*--brand: var\(--accent\);\s*\}/);
  expect(overrides).toMatch(/:root\[data-accent='fresh'\]\s*\{\s*--brand: var\(--fresh\);\s*\}/);
  const styles = read('apps/web/src/domains/identity/ui/identity.css');
  const rules = styles.slice(styles.indexOf('.account__accent'));
  expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(/i);
  expect(rules).toMatch(/width: 44px;\s*height: 44px;/);
});

describe.each(['quiet-luxury', 'liquid-glass'] as const)('chosen accent in light %s', (design) => {
  const light = THEME_IDS.filter((id) => id.startsWith('light-'));

  test.each(light)('white keeps 4.5:1 on both accent fills over %s', (id) => {
    const { colors } = applyDesign(themes[id], design);
    for (const accent of ['accent', 'fresh'] as const) {
      expect(contrast(rgba('#ffffff'), rgba(colors[accent]))).toBeGreaterThanOrEqual(4.5);
    }
  });

  test('the web writes that white text on the primary button and the skip link', () => {
    const css = read('apps/web/src/ui-kit/designs.css');
    expect(css).toMatch(
      new RegExp(
        `:root\\[data-mode='light'\\]\\[data-accent\\]:is\\(\\[data-theme='quiet-luxury'\\], \\[data-theme='liquid-glass'\\]\\)\\s*:is\\(\\.btn--primary, \\.skip-link\\)\\s*\\{\\s*color: white;`,
      ),
    );
  });
});
