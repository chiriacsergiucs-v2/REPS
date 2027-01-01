// SCR-098 Trends (RT-77, Task 133, F-125) at 390 and 1280 px: reached from the food day, the range of 7, 30 or 90 days,
// the sparkline's text alternative and the table with the same numbers, kcal and kJ apart, and the empty, not-enough and
// failed answers. The series read is replaced at the food domain index.
import { screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import type { SeriesDay } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const reads = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads,
}));

const dec = (value: string) => value as Decimal;
const TODAY = '2026-12-08' as CivilDate;
const day = (ago: number, energy: string, protein: string | null, unit: 'kcal' | 'kJ' = 'kcal'): SeriesDay => {
  const journalDate = addDays(TODAY, -ago);
  return {
    totals: { journalDate, lines: [{ unit, totalUnrounded: dec(energy), entryCount: 1 }] },
    macros: {
      journalDate,
      lines: protein ? [{ macro: 'protein', total: dec(protein), entriesWithValue: 1, entriesWithout: 0 }] : [],
    },
  };
};
const FIVE = [
  day(5, '2000', '100'),
  day(4, '2100', '110.5'),
  day(2, '1900', null),
  day(1, '2000', '90'),
  day(0, '1800', '95'),
];

beforeEach(() => void reads.getDailySeries.mockReset().mockImplementation(async () => ok(FIVE)));

const open = (width: 390 | 1280) => renderApp({ route: '/mancare/tendinte', width, account: CLIENT });
const cells = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => [
      within(row).getByRole('rowheader').textContent,
      ...within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ]);

describe.each(WIDTHS)('SCR-098 at %i px', (width) => {
  test('T-194 the food day links to it, and it opens on the last 90 days', async () => {
    const { user } = renderApp({ route: `/mancare/${TODAY}`, width, account: CLIENT });
    await user.click(await screen.findByRole('link', { name: tTrends('food.trends.link') }));
    expect(await screen.findByRole('heading', { level: 1, name: tTrends('food.trends.title') })).toBeTruthy();
    expect(document.title).toContain(tTrends('food.trends.title'));
    expect(screen.getByRole('button', { name: t('charts.range.90') }).getAttribute('aria-pressed')).toBe('true');
    expect(reads.getDailySeries).toHaveBeenLastCalledWith(addDays(TODAY, -89), TODAY);
    await screen.findByRole('heading', { level: 2, name: tTrends('food.trends.energy') });
    expectHeadingOutline();
  });

  test('the sparkline has a text alternative and the table carries the same numbers with the moving average', async () => {
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('charts.range.7') }));
    expect(reads.getDailySeries).toHaveBeenLastCalledWith(addDays(TODAY, -6), TODAY);
    const energy = await screen.findByRole('region', { name: tTrends('food.trends.energy') });
    await user.click(within(energy).getByText(t('chart.showTable')));
    // alpha = 2/(7+1): 2000, 2025, 1993.75, 1995.3125, 1946.484...
    expect(cells(within(energy).getByRole('table'))).toEqual([
      [formatCivilDate(addDays(TODAY, -5), 'dayMonth'), '2.000', '2.000'],
      [formatCivilDate(addDays(TODAY, -4), 'dayMonth'), '2.100', '2.025'],
      [formatCivilDate(addDays(TODAY, -2), 'dayMonth'), '1.900', '1.994'],
      [formatCivilDate(addDays(TODAY, -1), 'dayMonth'), '2.000', '1.995'],
      [formatCivilDate(TODAY, 'dayMonth'), '1.800', '1.946'],
    ]);
    const label = within(energy).getByRole('img').getAttribute('aria-label');
    expect(label).toBe(
      tTrends('food.trends.chart', {
        title: tTrends('food.trends.energy'),
        unit: t('food.unit.kcal'),
        first: '2.000',
        firstDay: formatCivilDate(addDays(TODAY, -5), 'dayMonth'),
        last: '1.800',
        lastDay: formatCivilDate(TODAY, 'dayMonth'),
        average: '1.946',
      }),
    );
    // A day without a protein value is left out, never 0; decimals carry the Romanian comma (T-216).
    const protein = screen.getByRole('region', { name: tTrends('food.trends.protein') });
    await user.click(within(protein).getByText(t('chart.showTable')));
    expect(cells(within(protein).getByRole('table')).map((row) => row[1])).toEqual(['100', '110,5', '90', '95']);
    expect(screen.getByText('5 din 7 zile')).toBeTruthy();
  });

  test('kcal and kJ are never merged: each has its own section', async () => {
    reads.getDailySeries.mockImplementation(async () => ok([...FIVE.slice(0, 4), day(0, '8000', null, 'kJ')]));
    open(width);
    for (const unit of ['kcal', 'kJ'])
      expect(await screen.findByRole('region', { name: tTrends('food.trends.energyIn', { unit }) })).toBeTruthy();
    expect(screen.getByText('5 din 90 de zile')).toBeTruthy();
  });

  test('fewer than 5 of the last 7 days says so and draws nothing; no day at all shows the empty state', async () => {
    reads.getDailySeries.mockImplementation(async () => ok(FIVE.slice(0, 4)));
    const { user } = open(width);
    expect(await screen.findByText(t('charts.food.notEnough'))).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    reads.getDailySeries.mockImplementation(async () => ok([]));
    await user.click(screen.getByRole('button', { name: t('charts.range.30') }));
    expect(await screen.findByText(t('charts.food.empty'))).toBeTruthy();
  });

  test('a failed read is said and can be retried', async () => {
    reads.getDailySeries.mockImplementationOnce(async () => err({ kind: 'server' }));
    const { user } = open(width);
    expect(await screen.findByRole('alert')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('region', { name: tTrends('food.trends.protein') })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('the axis of a trend drawing (UI audit 2027-01-01)', () => {
  test('the highest and lowest of the totals and their average are written beside it', async () => {
    open(390);
    const drawing = await screen.findByRole('img', { name: new RegExp(tTrends('food.trends.energy')) });
    const box = drawing.parentElement as HTMLElement;
    // The highest is written above the drawing, the lowest below it.
    const written = within(box).getAllByText(/kcal$/, { selector: 'p' });
    expect(written.slice(0, 2).map((p) => p.textContent)).toEqual(['2.100 kcal', '1.800 kcal']);
  });
});
