// Task 754 (CMP-218): drawnFraction and MacroBar. 0, below 0 and not a number draw 0; above 1 draws 1; the value text is
// never clamped; the bar is aria-hidden.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { drawnFraction, MacroBar } from '../../apps/web/src/ui-kit/MacroBar.tsx';

const markup = (fraction: number, valueText = '92 / 140 g') =>
  renderToStaticMarkup(createElement(MacroBar, { label: 'Proteine', valueText, fraction }));

describe('drawnFraction', () => {
  test('0, below 0 and not a number draw 0', () => {
    expect(drawnFraction(0)).toBe(0);
    expect(drawnFraction(-0.5)).toBe(0);
    expect(drawnFraction(-Infinity)).toBe(0);
    expect(drawnFraction(Number.NaN)).toBe(0);
    expect(drawnFraction(Infinity)).toBe(0);
  });

  test('above 1 draws 1 and 1 draws 1', () => {
    expect(drawnFraction(1)).toBe(1);
    expect(drawnFraction(1.01)).toBe(1);
    expect(drawnFraction(250)).toBe(1);
  });

  test('a fraction in between is drawn as is', () => {
    expect(drawnFraction(0.25)).toBe(0.25);
    expect(drawnFraction(0.657)).toBe(0.657);
  });
});

describe('MacroBar', () => {
  test('the track is aria-hidden and the fill carries the drawn fraction', () => {
    const html = markup(0.5);
    expect(html).toMatch(/<span class="macro__track" aria-hidden="true">/);
    expect(html).toContain('--bar-fill:0.5');
  });

  test('above the target the bar is full and the value text is not clamped', () => {
    const html = markup(1.4, '196 / 140 g');
    expect(html).toContain('--bar-fill:1');
    expect(html).toContain('196 / 140 g');
  });

  test('a fraction below 0 or not a number draws an empty bar and keeps the text', () => {
    for (const fraction of [-2, Number.NaN]) {
      const html = markup(fraction, '0 / 140 g');
      expect(html).toContain('--bar-fill:0');
      expect(html).toContain('0 / 140 g');
    }
  });

  test('the label and the value text are visible to assistive technology', () => {
    const html = markup(0.5);
    expect(html).toContain('<span class="macro__label">Proteine</span>');
    expect(html).toContain('<span class="macro__value">92 / 140 g</span>');
  });
});
