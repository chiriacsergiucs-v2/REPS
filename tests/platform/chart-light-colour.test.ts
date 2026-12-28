// Audit S42: inside a chart drawing on a light theme the brand and fresh greens take the dark focus token (WCAG 1.4.11).
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

test('light charts draw in the dark token, a chosen accent keeps its colour', () => {
  const css = readFileSync('apps/web/src/ui-kit/content.css', 'utf8');
  expect(css).toMatch(
    /:root\[data-mode='light'\] \.chart__svg \{\s*--brand: var\(--focus\);\s*--fresh: var\(--focus\);\s*\}/,
  );
  expect(css).toMatch(/:root\[data-mode='light'\]\[data-accent='accent'\] \.chart__svg \{\s*--brand: var\(--accent\);/);
});
