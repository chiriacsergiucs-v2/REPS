// SCR-098 (test-gaps: audit batch F, N57; UI audit B3): the four ranges with the "1 an" chip, each read and marked as
// pressed, and the line of day-total ends and range written under the sparkline.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { tTrends } from '@reps/i18n/trends';
import type { SeriesDay } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import { ok } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const reads = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads,
}));

const TODAY = '2026-12-08' as CivilDate;
const day = (ago: number, energy: string): SeriesDay => {
  const journalDate = addDays(TODAY, -ago);
  return {
    totals: { journalDate, lines: [{ unit: 'kcal', totalUnrounded: energy as Decimal, entryCount: 1 }] },
    macros: { journalDate, lines: [] },
  };
};
const FIVE = [day(5, '2000'), day(4, '2100'), day(2, '1900'), day(1, '2000'), day(0, '1800')];

beforeEach(() => void reads.getDailySeries.mockReset().mockImplementation(async () => ok(FIVE)));

describe.each(WIDTHS)('SCR-098 ranges at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/tendinte', width, account: CLIENT });

  test('7, 30, 90 days and "1 an" each read their period and mark only their own chip', async () => {
    const { user } = open();
    const group = await screen.findByRole('group', { name: t('charts.range') });
    const names = [t('charts.range.7'), t('charts.range.30'), t('charts.range.90'), tTrends('food.trends.year')];
    expect(
      within(group)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(names);
    for (const [index, days] of [7, 30, 90, 365].entries()) {
      const chip = within(group).getByRole('button', { name: names[index] as string });
      await user.click(chip);
      await waitFor(() => expect(reads.getDailySeries).toHaveBeenLastCalledWith(addDays(TODAY, 1 - days), TODAY));
      expect(
        within(group)
          .getAllByRole('button')
          .map((b) => b.getAttribute('aria-pressed')),
      ).toEqual([0, 1, 2, 3].map((i) => String(i === index)));
      expect(
        screen.getByText(
          t('charts.period', {
            from: formatCivilDate(addDays(TODAY, 1 - days), 'short'),
            to: formatCivilDate(TODAY, 'short'),
          }),
        ),
      ).toBeTruthy();
    }
  });

  test('under the sparkline the first and last day with their values and the range of the totals are written', async () => {
    open();
    const energy = await screen.findByRole('region', { name: tTrends('food.trends.energy') });
    expect(
      within(energy).getByText(
        tTrends('food.trends.values', {
          first: '2.000',
          firstDay: formatCivilDate(addDays(TODAY, -5), 'dayMonth'),
          last: '1.800',
          lastDay: formatCivilDate(TODAY, 'dayMonth'),
          min: '1.800',
          max: '2.100',
          unit: t('food.unit.kcal'),
        }),
      ),
    ).toBeTruthy();
  });
});
