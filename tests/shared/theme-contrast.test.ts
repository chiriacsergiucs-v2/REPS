// The designs laid over the token theme (ADR-062): every text and control colour pair of each design, light and dark, meets WCAG 2.2 AA
// (4.5:1 for text, 3:1 for brand fills, control borders and the focus ring), and an import accepts only a known identifier.
import { describe, expect, test } from 'vitest';
import { DESIGN_IDS, DESIGNS, parseDesignId } from '../../packages/tokens/src/themes.ts';

const channel = (hex: string, at: number) => {
  const value = parseInt(hex.slice(at, at + 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
};
const luminance = (hex: string) => 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

const cases = Object.entries(DESIGNS).flatMap(([id, design]) =>
  (['light', 'dark'] as const).map((mode) => [id, mode, design[mode]] as const),
);

describe.each(cases)('%s %s', (_id, _mode, theme) => {
  const { colors, surfaceSolid } = theme;
  test.each(['ink', 'muted', 'ok', 'warn', 'error'] as const)('%s text reads on every surface', (name) => {
    for (const surface of [colors.surface100, surfaceSolid]) {
      expect(contrast(colors[name].slice(0, 7), surface.slice(0, 7))).toBeGreaterThanOrEqual(4.5);
    }
  });
  test('text on the primary button reads', () => {
    expect(contrast(colors.brandInk, colors.brand)).toBeGreaterThanOrEqual(4.5);
  });
  // `brand` fills buttons and draws chart lines and borders; it is never a text colour.
  test.each(['brand', 'controlBorder', 'focus'] as const)('%s is visible on every surface', (name) => {
    for (const surface of [colors.surface100, surfaceSolid]) {
      expect(contrast(colors[name].slice(0, 7), surface.slice(0, 7))).toBeGreaterThanOrEqual(3);
    }
  });
});

test.each(['reps', 'quiet-luxury', 'liquid-glass', 'dark-titanium', 'new-67'])('%s is no longer a design', (id) => {
  expect(parseDesignId(id)).toBeNull();
});

test('the two designs', () => {
  expect(DESIGN_IDS).toEqual(['barbat', 'femeie']);
});
