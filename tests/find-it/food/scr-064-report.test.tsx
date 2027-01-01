// SCR-064 Nutrition report (RT-40, Task 135, PF-053) at 390 and 1280 px, Romanian text: reached by role; the print
// stylesheet hides the app chrome; the screen sends no request itself; an inverted range shows the typed message; an
// empty range shows the empty state; unknown macros read "necunoscut", never 0; kcal and kJ stay apart; ro-RO numbers and
// dates (T-191, T-194..T-198, T-216, T-181). With F-017 off the route is absent: tests/ui/app/feature-routes-off.test.ts
// (T-201). The two series reads are replaced at the food domain index; nothing else is faked.
import { readFileSync } from 'node:fs';
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { NUTRIENT_LABEL } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const reads = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads,
}));

const dec = (value: string) => value as Decimal;
const date = (value: string) => value as CivilDate;
const D1 = date('2026-12-03');
const D2 = date('2026-12-05');

let fetchSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  reads.getDailySeries.mockReset().mockImplementation(async () =>
    ok([
      {
        totals: {
          journalDate: D1,
          lines: [
            { unit: 'kcal', totalUnrounded: dec('1850.4'), entryCount: 3 },
            { unit: 'kJ', totalUnrounded: dec('840'), entryCount: 1 },
          ],
        },
        macros: {
          journalDate: D1,
          lines: [
            { macro: 'carbohydrate', total: dec('210.25'), entriesWithValue: 3, entriesWithout: 0 },
            { macro: 'protein', total: dec('80'), entriesWithValue: 2, entriesWithout: 1 },
            { macro: 'fat', total: dec('0'), entriesWithValue: 0, entriesWithout: 3 },
          ],
        },
      },
      {
        totals: { journalDate: D2, lines: [{ unit: 'kcal', totalUnrounded: dec('2400'), entryCount: 2 }] },
        macros: { journalDate: D2, lines: [] },
      },
    ]),
  );
  reads.getNutrientSeries.mockReset().mockImplementation(async () =>
    ok([
      {
        journalDate: D1,
        lines: [
          { nutrient: 'fibre', total: dec('25.5'), entriesWithValue: 2, entriesWithout: 1 },
          { nutrient: 'sodium', total: dec('0'), entriesWithValue: 0, entriesWithout: 3 },
        ],
      },
    ]),
  );
  fetchSpy = vi.spyOn(globalThis, 'fetch');
});
afterEach(() => vi.restoreAllMocks());

const open = (width: 390 | 1280) => renderApp({ route: '/mancare/raport', width, account: CLIENT });
const show = () => screen.getByRole('button', { name: t('food.report.show') });

describe.each(WIDTHS)('SCR-064 at %i px', (width) => {
  test('T-194 reached by role: heading, intro, both dates (last seven days) and the show button; no report yet', async () => {
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('food.report.title') })).toBeTruthy();
    expect(screen.getByText(t('food.report.intro'))).toBeTruthy();
    expect((screen.getByLabelText(t('food.report.from')) as HTMLInputElement).value).toBe('2026-12-02');
    expect((screen.getByLabelText(t('food.report.to')) as HTMLInputElement).value).toBe('2026-12-08');
    expect(show()).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(reads.getDailySeries).not.toHaveBeenCalled();
    expectHeadingOutline();
  });

  test('T-216 the report lists each day with ro-RO energy, macros, "necunoscut" and incomplete marks; kcal and kJ stay apart', async () => {
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.report.show') }));
    const article = await screen.findByRole('article', { name: t('food.report.title') });
    expect(reads.getDailySeries).toHaveBeenCalledWith('2026-12-02', '2026-12-08');
    expect(reads.getNutrientSeries).toHaveBeenCalledWith('2026-12-02', '2026-12-08');
    expect(
      within(article).getByText(
        t('food.report.range', {
          from: formatCivilDate('2026-12-02' as CivilDate, 'short'),
          to: formatCivilDate('2026-12-08' as CivilDate, 'short'),
        }),
      ),
    ).toBeTruthy();
    const table = within(article).getByRole('table', { name: t('food.report.daysHeading') });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      t('food.report.col.date'),
      t('food.report.col.energy'),
      t('food.report.col.carbohydrate'),
      t('food.report.col.protein'),
      t('food.report.col.fat'),
    ]);
    const rows = within(table).getAllByRole('row').slice(1);
    // Two days and the daily macro averages.
    expect(rows).toHaveLength(3);
    expect(within(rows[2] as HTMLElement).getByRole('rowheader').textContent).toBe(t('food.report.average'));
    const first = within(rows[0] as HTMLElement);
    expect(first.getByRole('rowheader').textContent).toBe(formatCivilDate(D1, 'dayMonth'));
    const cells = first.getAllByRole('cell');
    // kcal and kJ are separate lines of one cell, never added; 1850.4 rounds once to 1.850.
    expect(within(cells[0] as HTMLElement).getByText('1.850 kcal')).toBeTruthy();
    expect(within(cells[0] as HTMLElement).getByText('840 kJ')).toBeTruthy();
    expect(cells[1]?.textContent).toBe('210,3');
    expect(cells[2]?.textContent).toBe('80 (incomplet)');
    // No entry carries fat: unknown, never 0.
    expect(cells[3]?.textContent).toBe('necunoscut');
    const second = within(rows[1] as HTMLElement);
    expect(second.getByRole('rowheader').textContent).toBe(formatCivilDate(D2, 'dayMonth'));
    expect(second.getByText('2.400 kcal')).toBeTruthy();
    // A day with no macro rows has no known macro: three unknowns, never 0.
    expect(
      second
        .getAllByRole('cell')
        .slice(1)
        .map((c) => c.textContent),
    ).toEqual(['necunoscut', 'necunoscut', 'necunoscut']);
    expect(within(article).queryByText(/(^|\s)0(\s|$)/)).toBeNull();
    // The nutrient part: a known total with its incomplete count, and an unknown one.
    const nutrients = within(article).getByRole('region', { name: t('food.report.nutrientsHeading') });
    expect(
      within(nutrients).getByText(
        t('food.report.nutrientIncomplete', {
          line: t('food.report.nutrientLine', {
            nutrient: t(NUTRIENT_LABEL.fibre),
            amount: '25,5',
            unit: t('food.measure.g'),
          }),
          n: '1',
        }),
      ),
    ).toBeTruthy();
    expect(
      within(nutrients).getByText(t('food.report.nutrientUnknown', { nutrient: t(NUTRIENT_LABEL.sodium) })),
    ).toBeTruthy();
    expect(within(article).getByText(t('food.report.note'))).toBeTruthy();
  });

  test('T-181 the screen sends no request itself: the reads are the only door, and no network call is made', async () => {
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.report.show') }));
    await screen.findByRole('article', { name: t('food.report.title') });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(reads.getDailySeries).toHaveBeenCalledTimes(1);
    expect(reads.getNutrientSeries).toHaveBeenCalledTimes(1);
  });

  test('an inverted range shows the typed message and reads nothing', async () => {
    const { user } = open(width);
    const from = await screen.findByLabelText(t('food.report.from'));
    await user.clear(from);
    await user.type(from, '2026-12-09');
    await user.click(show());
    expect(await screen.findByText(t('food.report.rangeInvalid'))).toBeTruthy();
    expect(screen.getByLabelText(t('food.report.to')).getAttribute('aria-invalid')).toBe('true');
    expect(reads.getDailySeries).not.toHaveBeenCalled();
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('a missing date shows "Alege ambele date." and reads nothing', async () => {
    const { user } = open(width);
    await user.clear(await screen.findByLabelText(t('food.report.to')));
    await user.click(show());
    expect(await screen.findByText(t('food.dateNeeded'))).toBeTruthy();
    expect(screen.getByLabelText(t('food.report.to')).getAttribute('aria-invalid')).toBe('true');
    expect(reads.getDailySeries).not.toHaveBeenCalled();
  });

  test('an empty range shows the range and the empty state, no table', async () => {
    reads.getDailySeries.mockImplementation(async () => ok([]));
    reads.getNutrientSeries.mockImplementation(async () => ok([]));
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.report.show') }));
    expect(await screen.findByText(t('food.report.empty'))).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });

  test('a failed read shows the load message and no report', async () => {
    reads.getDailySeries.mockImplementation(async () => err({ kind: 'offline' }));
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.report.show') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.report.loadFailed'));
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('the print button opens the browser print dialog', async () => {
    const print = vi.fn();
    window.print = print;
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.report.show') }));
    await user.click(await screen.findByRole('button', { name: t('food.report.print') }));
    expect(print).toHaveBeenCalledTimes(1);
  });
});

describe('print stylesheet (T-198)', () => {
  const css = readFileSync('apps/web/src/domains/food/ui/food.css', 'utf8');
  const printBlock = css.slice(css.indexOf('@media print'));

  test('the print view hides the app chrome and the report controls, and shows the print-only title', () => {
    const hidden = /([^{}]*)\{\s*display:\s*none\s*!important;?\s*\}/.exec(printBlock)?.[1] ?? '';
    for (const selector of ['.skip-link', '.topbar', '.nav', '.banner', '.toast-region', '.back', '.report__controls'])
      expect(hidden).toContain(selector);
    expect(/\.report__print-only\s*\{\s*display:\s*block/.test(printBlock)).toBe(true);
    // On screen the print-only title is hidden.
    expect(/^\.report__print-only\s*\{\s*display:\s*none/m.test(css)).toBe(true);
  });

  test('the controls and the chrome carry the classes the print rules name', async () => {
    reads.getDailySeries.mockResolvedValue(ok([]));
    reads.getNutrientSeries.mockResolvedValue(ok([]));
    open(390);
    const heading = await screen.findByRole('heading', { level: 1, name: t('food.report.title') });
    expect(heading.closest('.report__controls')).not.toBeNull();
    expect(screen.getByRole('button', { name: t('food.report.show') }).closest('.report__controls')).not.toBeNull();
    expect(screen.getByRole('link', { name: /Sari la conținut/ }).classList.contains('skip-link')).toBe(true);
    expect(screen.getByRole('banner').classList.contains('topbar')).toBe(true);
    expect(screen.getByRole('navigation', { name: /principală/ }).classList.contains('nav')).toBe(true);
  });
});
