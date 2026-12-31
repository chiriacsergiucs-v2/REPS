// SCR-065 History (RT-41, Task 218) at 390 and 1280 px: the ranges 7, 30 and 90 days switch and reload; food logged on
// fewer than 5 of the last 7 days shows "not enough data" and no chart; an empty part shows the empty state; the chart
// tables hold every value; the series are drawn as the database returned them (nothing recomputed). T-191, T-194..T-196,
// T-199. With F-017 or F-018 off the route is absent: tests/ui/app/feature-routes-off.test.ts (T-201). The two series
// reads are replaced at the domain indexes (the screen reads them through `foodSeriesReads` and `strengthSeriesReads`).
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const reads = vi.hoisted(() => ({
  food: { getDailySeries: vi.fn(), getNutrientSeries: vi.fn() },
  strength: { getDailySeries: vi.fn() },
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads.food,
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  strengthSeriesReads: reads.strength,
}));

const TODAY = '2026-12-08' as CivilDate; // the clock of renderApp
const day = (date: string, total: string) => ({
  totals: {
    journalDate: date as CivilDate,
    lines: [{ unit: 'kcal' as const, totalUnrounded: total as Decimal, entryCount: 3 }],
  },
  macros: { journalDate: date as CivilDate, lines: [] },
});
const SEVEN = ['2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08'];
const foodDays = (dates: string[]) => dates.map((date, i) => day(date, String(1800 + i * 100)));

beforeEach(() => {
  reads.food.getDailySeries.mockReset().mockImplementation(async () => ok(foodDays(SEVEN)));
  reads.food.getNutrientSeries.mockReset().mockImplementation(async () => ok([]));
  reads.strength.getDailySeries.mockReset().mockImplementation(async () =>
    ok([
      { sessionDate: '2026-12-03' as CivilDate, sessionCount: 1, setCount: 12 },
      { sessionDate: '2026-12-06' as CivilDate, sessionCount: 2, setCount: 20 },
    ]),
  );
});
afterEach(() => vi.restoreAllMocks());

const open = (width: 390 | 1280) => renderApp({ route: '/istoric', width, account: CLIENT });
const part = (heading: string) => screen.findByRole('region', { name: heading });
const cells = (table: HTMLElement) =>
  within(table)
    .getAllByRole('row', { hidden: true })
    .slice(1)
    .map((row) => row.textContent);

describe.each(WIDTHS)('SCR-065 at %i px', (width) => {
  test('T-194 the 7-day range shows the period, the food chart and the strength chart with every value in their tables', async () => {
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('charts.title') })).toBeTruthy();
    expect(
      screen.getByText(
        t('charts.period', {
          from: formatCivilDate('2026-12-02' as CivilDate, 'short'),
          to: formatCivilDate(TODAY, 'short'),
        }),
      ),
    ).toBeTruthy();
    const food = await part(t('charts.food.heading'));
    const foodTable = await within(food).findByRole('table', { hidden: true });
    expect(cells(foodTable)).toEqual([
      '2 dec.1.800',
      '3 dec.1.900',
      '4 dec.2.000',
      '5 dec.2.100',
      '6 dec.2.200',
      '7 dec.2.300',
      '8 dec.2.400',
    ]);
    expect(
      within(food).getByText(t('chart.axes', { y: t('charts.food.y', { unit: 'kcal' }), x: t('charts.x') })),
    ).toBeTruthy();
    const strength = await part(t('charts.strength.heading'));
    expect(cells(within(strength).getByRole('table', { hidden: true }))).toEqual(['3 dec.12', '6 dec.20']);
    expect(reads.food.getDailySeries).toHaveBeenCalledWith('2026-12-02', TODAY);
    expect(reads.strength.getDailySeries).toHaveBeenCalledWith('2026-12-02', TODAY);
    expectHeadingOutline();
  });

  test('T-194 the ranges 7, 30 and 90 days switch and reload both series', async () => {
    const { user } = open(width);
    await part(t('charts.food.heading'));
    await within(await part(t('charts.food.heading'))).findByRole('table', { hidden: true });
    await user.click(screen.getByRole('button', { name: t('charts.range.30') }));
    await waitFor(() => expect(reads.food.getDailySeries).toHaveBeenLastCalledWith('2026-11-09', TODAY));
    expect(reads.strength.getDailySeries).toHaveBeenLastCalledWith('2026-11-09', TODAY);
    expect(
      await screen.findByText(
        t('charts.period', {
          from: formatCivilDate('2026-11-09' as CivilDate, 'short'),
          to: formatCivilDate(TODAY, 'short'),
        }),
      ),
    ).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('charts.range.90') }));
    await waitFor(() => expect(reads.food.getDailySeries).toHaveBeenLastCalledWith('2026-09-10', TODAY));
    expect(reads.strength.getDailySeries).toHaveBeenLastCalledWith('2026-09-10', TODAY);
    await user.click(screen.getByRole('button', { name: t('charts.range.7') }));
    await waitFor(() => expect(reads.food.getDailySeries).toHaveBeenLastCalledWith('2026-12-02', TODAY));
    expect(reads.food.getDailySeries).toHaveBeenCalledTimes(4);
    expect(reads.strength.getDailySeries).toHaveBeenCalledTimes(4);
  });

  test('food logged on 4 of the last 7 days shows "not enough data" and no food chart; strength still draws', async () => {
    reads.food.getDailySeries.mockImplementation(async () =>
      ok(foodDays(['2026-12-02', '2026-12-04', '2026-12-06', '2026-12-08'])),
    );
    open(width);
    const food = await part(t('charts.food.heading'));
    expect((await within(food).findByRole('status')).textContent).toBe(t('charts.food.notEnough'));
    expect(within(food).queryByRole('table', { hidden: true })).toBeNull();
    expect(within(food).queryByText(t('charts.food.title'))).toBeNull();
    expect(within(await part(t('charts.strength.heading'))).getByRole('table', { hidden: true })).toBeTruthy();
  });

  test('food logged on exactly 5 of the last 7 days is enough; days before the last 7 do not count', async () => {
    reads.food.getDailySeries.mockImplementation(async () =>
      ok(
        foodDays([
          '2026-11-20',
          '2026-11-21',
          '2026-11-22',
          '2026-12-02',
          '2026-12-04',
          '2026-12-05',
          '2026-12-07',
          '2026-12-08',
        ]),
      ),
    );
    open(width);
    const food = await part(t('charts.food.heading'));
    expect(await within(food).findByRole('table', { hidden: true })).toBeTruthy();
    expect(within(food).queryByText(t('charts.food.notEnough'))).toBeNull();
  });

  test('an empty part shows its empty state and no chart', async () => {
    reads.food.getDailySeries.mockImplementation(async () => ok([]));
    reads.strength.getDailySeries.mockImplementation(async () => ok([]));
    open(width);
    expect(await screen.findByText(t('charts.food.empty'))).toBeTruthy();
    expect(screen.getByText(t('charts.strength.empty'))).toBeTruthy();
    expect(screen.queryByRole('table', { hidden: true })).toBeNull();
  });

  test('the series are drawn as read: each value is the database total, one read per series, no nutrient read', async () => {
    reads.food.getDailySeries.mockImplementation(async () => ok(SEVEN.map((date) => day(date, '2345.678'))));
    open(width);
    const food = await part(t('charts.food.heading'));
    const table = await within(food).findByRole('table', { hidden: true });
    expect(new Set(cells(table).map((c) => c?.replace(/^\d+ dec\./, '')))).toEqual(new Set(['2.346']));
    expect(reads.food.getDailySeries).toHaveBeenCalledTimes(1);
    expect(reads.food.getNutrientSeries).not.toHaveBeenCalled();
  });

  test('a failed read shows the load message in its own part and leaves the other part', async () => {
    reads.food.getDailySeries.mockImplementation(async () => err({ kind: 'offline' }));
    open(width);
    const food = await part(t('charts.food.heading'));
    expect(within(food).getByRole('alert').textContent).toBe(t('charts.loadFailed'));
    expect(within(await part(t('charts.strength.heading'))).getByRole('table', { hidden: true })).toBeTruthy();
  });

  test('a failed strength read shows the load message in the strength part', async () => {
    reads.strength.getDailySeries.mockImplementation(async () => err({ kind: 'offline' }));
    open(width);
    const strength = await part(t('charts.strength.heading'));
    expect(within(strength).getByRole('alert').textContent).toBe(t('charts.loadFailed'));
  });
});

describe('SCR-065 a failed read', () => {
  test('offers a retry that reads the series again', async () => {
    reads.food.getDailySeries.mockImplementationOnce(async () => err({ kind: 'offline' as const }));
    const { user } = open(390);
    const food = await part(t('charts.food.heading'));
    await user.click(await within(food).findByRole('button', { name: t('action.retry') }));
    expect(await within(await part(t('charts.food.heading'))).findByRole('table', { hidden: true })).toBeTruthy();
  });
});

test('a screen left open past midnight moves to the new day when the app comes back to the front', async () => {
  let now = '2026-12-08T10:00:00.000Z';
  renderApp({ route: '/istoric', account: CLIENT, clock: () => now });
  const period = (from: string, to: CivilDate) =>
    t('charts.period', {
      from: formatCivilDate(from as CivilDate, 'short'),
      to: formatCivilDate(to, 'short'),
    });
  expect(await screen.findByText(period('2026-12-02', TODAY))).toBeTruthy();
  now = '2026-12-09T10:00:00.000Z';
  act(() => void window.dispatchEvent(new Event('focus')));
  expect(await screen.findByText(period('2026-12-03', '2026-12-09' as CivilDate))).toBeTruthy();
});
