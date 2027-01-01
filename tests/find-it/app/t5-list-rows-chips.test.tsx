// UI audit B3 (#512): the journal and workouts links are list rows, and the history range is a segmented choice like the others. The colours themselves are not visible in jsdom, so the stylesheet rule is read.
import { screen, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/all.ts';
import '../modules/strength.ts';

afterEach(resetStrength);

/** The link is alone in its list item. */
function expectRow(link: HTMLElement): void {
  const item = link.closest('li');
  expect(item?.closest('ul')).not.toBeNull();
  expect(within(item as HTMLElement).getAllByRole('link')).toEqual([link]);
}

describe.each(WIDTHS)('list rows and the range choice at %i px', (width) => {
  test('the journal links to the week and the history as list rows', async () => {
    renderApp({ route: '/jurnal', width, account: CLIENT });
    for (const name of [t('weekly.title'), t('charts.title')]) {
      expectRow(await screen.findByRole('link', { name }));
    }
  });

  test('the workouts screen links to its other screens as list rows of one navigation', async () => {
    renderStrength({ route: '/antrenamente', width, strength: fakeStrength() });
    const nav = await screen.findByRole('navigation', { name: t('workouts.links') });
    const links = within(nav).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toContain(t('workouts.calendar'));
    for (const link of links) expectRow(link);
  });

  test('the history range is a segmented choice: the chosen one is checked and marked, and choosing moves both', async () => {
    const { user } = renderApp({ route: '/istoric', width, account: CLIENT });
    const group = await screen.findByRole('radiogroup', { name: t('charts.range') });
    const options = () => within(group).getAllByRole<HTMLInputElement>('radio');
    const chosen = () => options().filter((option) => option.checked);
    expect(chosen()).toHaveLength(1);
    const next = options().find((option) => option !== chosen()[0]) as HTMLInputElement;
    await user.click(next);
    expect(chosen()).toEqual([next]);
    for (const option of options()) {
      const label = option.closest('label') as HTMLElement;
      expect(label.classList.contains('choice__option--on')).toBe(option === next);
    }
  });
});

describe('chip style', () => {
  test('a selected chip is tinted with a focus border, not filled with the brand colour', () => {
    const css = readFileSync(resolve('apps/web/src/ui-kit/kit.css'), 'utf8');
    const rule = /^\.chip--selected \{[^}]*\}/m.exec(css)?.[0] ?? '';
    expect(rule).toContain('background: var(--brand-tint);');
    expect(rule).toContain('border-color: var(--focus);');
    expect(rule).toContain('color: var(--ink);');
  });
});
