// LineChart (Task 217, PF-051): a series renders the drawing, ro-RO axis numbers and the table with every value (QG-16);
// an empty series shows the empty text; colours follow light and dark (T-197, T-198): the drawing uses token variables
// only, and every token it names is defined for each theme.
import { readFileSync } from 'node:fs';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { LineChart } from '../../../apps/web/src/ui-kit/index.ts';

afterEach(cleanup);

const points = [
  { label: '1 dec.', value: 1200 },
  { label: '2 dec.', value: 2500.5 },
  { label: '3 dec.', value: 1800 },
];

describe('LineChart', () => {
  test('T-198 a series renders the figure with its title, a drawing hidden from assistive technology and the axes text', () => {
    const { container } = render(
      <LineChart title="Energie pe zi" xLabel="Ziua" yLabel="Energie (kcal)" points={points} />,
    );
    const figure = screen.getByRole('figure');
    expect(
      within(figure)
        .getAllByText('Energie pe zi')
        .map((node) => node.tagName),
    ).toEqual(['FIGCAPTION', 'CAPTION']);
    expect(within(figure).getByText(t('chart.axes', { y: 'Energie (kcal)', x: 'Ziua' }))).toBeTruthy();
    const svg = figure.querySelector('svg');
    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('focusable')).toBe('false');
    expect(container.querySelectorAll('circle')).toHaveLength(3);
    expect(container.querySelector('path')?.getAttribute('d')).toMatch(
      /^M[\d.]+ [\d.]+ L[\d.]+ [\d.]+ L[\d.]+ [\d.]+$/,
    );
    expect(screen.queryByText(t('chart.empty'))).toBeNull();
  });

  test('QG-07 the axis numbers use ro-RO grouping and the decimal comma', () => {
    const { container } = render(
      <LineChart title="Energie pe zi" xLabel="Ziua" yLabel="Energie" points={points} fractionDigits={1} />,
    );
    const axis = [...container.querySelectorAll('svg text')].map((node) => node.textContent);
    // Round steps around the data: 0, 1000, 2000, 3000 in ro-RO.
    expect(axis).toEqual(expect.arrayContaining(['0', '1.000', '2.000', '3.000']));
    expect(axis).toEqual(expect.arrayContaining(['1 dec.', '3 dec.']));
    expect(axis.some((text) => /\d\.\d{1,2}$/.test(text ?? ''))).toBe(false);
    cleanup();
    // A step of 2,5 shows the decimal comma.
    const small = render(
      <LineChart title="a" xLabel="x" yLabel="y" points={[{ label: 'l', value: 9 }]} fractionDigits={1} />,
    );
    const ticks = [...small.container.querySelectorAll('svg text')].map((node) => node.textContent);
    expect(ticks).toEqual(expect.arrayContaining(['0', '2,5', '5', '7,5', '10']));
  });

  test('QG-16 the table holds every value with its label, formatted in ro-RO', () => {
    render(
      <LineChart title="Energie pe zi" xLabel="Ziua" yLabel="Energie (kcal)" points={points} fractionDigits={1} />,
    );
    const table = screen.getByRole('table', { name: 'Energie pe zi', hidden: true });
    expect(within(table).getByRole('columnheader', { name: 'Ziua', hidden: true })).toBeTruthy();
    expect(within(table).getByRole('columnheader', { name: 'Energie (kcal)', hidden: true })).toBeTruthy();
    const rows = within(table).getAllByRole('row', { hidden: true }).slice(1);
    expect(rows.map((row) => row.textContent)).toEqual(['1 dec.1.200', '2 dec.2.500,5', '3 dec.1.800']);
    expect(screen.getByText(t('chart.showTable'))).toBeTruthy();
  });

  test('an empty series shows the empty text, no axis and no table', () => {
    const { container } = render(<LineChart title="Energie pe zi" xLabel="Ziua" yLabel="Energie" points={[]} />);
    expect(screen.getByText(t('chart.empty'))).toBeTruthy();
    expect(screen.getByText('Energie pe zi').tagName).toBe('FIGCAPTION');
    expect(container.querySelector('svg')).toBeNull();
    expect(screen.queryByRole('table', { hidden: true })).toBeNull();
  });

  test('a series of only non-finite values is empty; a single point is drawn once', () => {
    const { unmount } = render(
      <LineChart title="a" xLabel="x" yLabel="y" points={[{ label: 'l', value: Number.NaN }]} />,
    );
    expect(screen.getByText(t('chart.empty'))).toBeTruthy();
    unmount();
    const { container } = render(<LineChart title="a" xLabel="x" yLabel="y" points={[{ label: 'l', value: 3 }]} />);
    expect(container.querySelectorAll('circle')).toHaveLength(1);
  });

  test('T-197 T-198 colours are token variables only, and each token exists in every theme', () => {
    const { container } = render(<LineChart title="a" xLabel="x" yLabel="y" points={points} />);
    const used = new Set<string>();
    for (const node of container.querySelectorAll<SVGElement>('svg *')) {
      expect(node.getAttribute('fill')).toSatisfy((v: string | null) => v === null || v === 'none');
      expect(node.getAttribute('stroke')).toBeNull();
      const style = node.getAttribute('style') ?? '';
      for (const [, value] of style.matchAll(/(?:fill|stroke):\s*([^;]+)/g)) {
        expect(value).toMatch(/^var\(--[a-z-]+\)$/);
        used.add(value?.slice(4, -1) ?? '');
      }
    }
    expect([...used].sort()).toEqual(['--brand', '--card-border', '--muted']);
    const css = readFileSync('packages/tokens/src/web.css', 'utf8');
    // Six themes: the bare :root is dark glass (the default); the five others are selected by mode and surface.
    const themes = css
      .split(/(?=^:root)/m)
      .filter((block) => block.startsWith(':root') && !/^[^{]*:not\(\[data-accent\]\)/.test(block));
    expect(themes).toHaveLength(6);
    // A dark theme inherits a value equal to the default's from the bare :root; a light theme must set its own.
    for (const block of themes.filter((css, i) => i === 0 || css.includes("data-mode='light'")))
      for (const token of ['--card-border', '--muted']) expect(block).toContain(`${token}:`);
    // --brand sits apart, in the rules a chosen accent switches off.
    expect(css).toMatch(/^:root:not\(\[data-accent\]\) \{\s*--brand:/m);
  });
});
