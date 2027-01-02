// SCR-067 Nutrient analysis (RT-43, Task 154, PF-019) at 390 and 1280 px: every nutrient is listed in ro-RO; unknown
// and the incomplete count show; no comparison appears; the route is absent with F-094 off
// (tests/ui/app/feature-routes-off.test.ts, T-201). The nutrient read is replaced at the food domain index.
import { screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { NUTRIENT_KEYS } from '@reps/domain-food/model';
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
const TODAY = '2026-12-08' as CivilDate;

beforeEach(() => {
  reads.getNutrientSeries.mockReset().mockImplementation(async () =>
    ok([
      {
        journalDate: TODAY,
        lines: [
          { nutrient: 'fibre', total: dec('12.25'), entriesWithValue: 2, entriesWithout: 1 },
          { nutrient: 'sodium', total: dec('1500'), entriesWithValue: 1, entriesWithout: 0 },
          { nutrient: 'salt', total: dec('0'), entriesWithValue: 0, entriesWithout: 2 },
        ],
      },
    ]),
  );
});
afterEach(() => vi.restoreAllMocks());

const open = (width: 390 | 1280) => renderApp({ route: '/mancare/analiza', width, account: CLIENT });
const run = async (user: ReturnType<typeof open>['user']) => {
  await user.click(await screen.findByRole('button', { name: t('food.analysis.show') }));
  return screen.findByRole('article', { name: t('food.analysis.title') });
};

describe.each(WIDTHS)('SCR-067 at %i px', (width) => {
  test('T-194 reached by role: heading, both dates start on today, the show button; nothing is read yet', async () => {
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('food.analysis.title') })).toBeTruthy();
    expect((screen.getByLabelText(t('food.report.from')) as HTMLInputElement).value).toBe(TODAY);
    expect((screen.getByLabelText(t('food.report.to')) as HTMLInputElement).value).toBe(TODAY);
    expect(reads.getNutrientSeries).not.toHaveBeenCalled();
    expectHeadingOutline();
  });

  test('every nutrient is listed with its ro-RO total and unit; unknown reads "necunoscut" and the incomplete count shows', async () => {
    const { user } = open(width);
    const article = await run(user);
    expect(reads.getNutrientSeries).toHaveBeenCalledWith(TODAY, TODAY);
    expect(
      within(article).getByText(
        t('food.report.range', { from: formatCivilDate(TODAY, 'short'), to: formatCivilDate(TODAY, 'short') }),
      ),
    ).toBeTruthy();
    const table = within(article).getByRole('table', { name: t('food.analysis.title') });
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([t('food.analysis.col.nutrient'), t('food.analysis.col.total'), t('food.analysis.col.incomplete')]);
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(NUTRIENT_KEYS.length);
    const byName = Object.fromEntries(
      rows.map((row) => [
        within(row).getByRole('rowheader').textContent,
        within(row)
          .getAllByRole('cell')
          .map((cell) => cell.textContent),
      ]),
    );
    expect(Object.keys(byName)).toEqual(NUTRIENT_KEYS.map((key) => t(NUTRIENT_LABEL[key])));
    expect(byName[t(NUTRIENT_LABEL.fibre)]).toEqual([`12,3 ${t('food.measure.g')}`, '1 intrare']);
    expect(byName[t(NUTRIENT_LABEL.sodium)]).toEqual([`1500 ${t('food.unit.mg')}`, '0 intrări']);
    // Salt has two entries without a value and none with one: unknown, never 0.
    expect(byName[t(NUTRIENT_LABEL.salt)]).toEqual(['necunoscut', '2 intrări']);
    expect(byName[t(NUTRIENT_LABEL.sugars)]).toEqual(['necunoscut', '0 intrări']);
    expect(byName[t(NUTRIENT_LABEL.cholesterol)]).toEqual(['necunoscut', '0 intrări']);
  });

  test('no comparison appears: no reference column, no percentage, no recommended value', async () => {
    const { user } = open(width);
    const article = await run(user);
    expect(within(article).getAllByRole('columnheader')).toHaveLength(3);
    expect(article.textContent).not.toMatch(/%|recomand|referin|necesar|EFSA|obiectiv|țintă/i);
  });

  test('a range with no nutrient value shows the empty state', async () => {
    reads.getNutrientSeries.mockImplementation(async () => ok([]));
    const { user } = open(width);
    await user.click(await screen.findByRole('button', { name: t('food.analysis.show') }));
    expect(await screen.findByText(t('food.analysis.empty'))).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('an inverted range shows the typed message and reads nothing; a failed read shows the load message', async () => {
    const { user } = open(width);
    const from = await screen.findByLabelText(t('food.report.from'));
    await user.clear(from);
    await user.type(from, '2026-12-09');
    await user.click(screen.getByRole('button', { name: t('food.analysis.show') }));
    expect(await screen.findByText(t('food.report.rangeInvalid'))).toBeTruthy();
    expect(screen.getByLabelText(t('food.report.to')).getAttribute('aria-invalid')).toBe('true');
    expect(reads.getNutrientSeries).not.toHaveBeenCalled();
    reads.getNutrientSeries.mockImplementation(async () => err({ kind: 'offline' }));
    await user.clear(from);
    await user.type(from, '2026-12-08');
    await user.click(screen.getByRole('button', { name: t('food.analysis.show') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.report.loadFailed'));
    expect(screen.queryByRole('table')).toBeNull();
  });
});
