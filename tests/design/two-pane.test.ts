// G-057 (WP-059; screens.md › Responsive of SCR-022, SCR-042 and SCR-044): the 1280 px two-pane layouts. jsdom runs no
// layout, so the stylesheet is read: one column by default, and from the 1024 px breakpoint (as SCR-010 and SCR-030)
// the pane grid with the widths the screens name. The find-it tests (scr-042, scr-044, scr-022-coaching) check that the
// markup uses these classes with the content in the named pane; the rail and pane-heading checks of ui-tests.md §7
// are not asserted on any screen yet.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

/** The declarations of `selector` inside `@media (min-width: 1024px)` blocks of a stylesheet, comments removed. */
function wideRule(file: string, selector: string): string {
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const blocks = [...css.matchAll(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/g)].map((m) => m[1] ?? '');
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rule = new RegExp(`(?:^|[},\\s])${escaped}\\s*\\{([^}]*)\\}`);
  return blocks
    .map((b) => rule.exec(b)?.[1] ?? '')
    .join(' ')
    .replace(/\s+/g, ' ');
}

describe('G-057 two panes at 1280 px', () => {
  test('SCR-042: note and sharing on the left (320 px), sessions on the right', () => {
    const panes = wideRule('src/app/client.css', '.client__panes');
    expect(panes).toContain('display: grid;');
    expect(panes).toContain('grid-template-columns: 320px minmax(0, 1fr);');
  });

  test('SCR-044: sets on the left, notes and comments on the right', () => {
    const panes = wideRule('src/app/client.css', '.client__session');
    expect(panes).toContain('display: grid;');
    expect(panes).toContain('grid-template-columns: 360px 344px;');
  });

  test('SCR-022: sets on the left (360 px), coaching panel on the right (344 px)', () => {
    const panes = wideRule('src/domains/strength/ui/strength.css', '.strength__session');
    expect(panes).toContain('display: grid;');
    expect(panes).toContain('grid-template-columns: 360px 344px;');
  });
});
