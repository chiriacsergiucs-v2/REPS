// Weekly budget section of SCR-056 (F-107, Task 213; `BudgetSection` and the `food.budget.*` keys) at 390 and 1280 px:
// set a budget and see the remaining and per-day figures in ro-RO (T-216); a failed save and an offline save show a typed
// message; no section when F-107 is off (tests/find-it/food/scr-056-budget-off.test.tsx, T-201). The budget adapter
// `foodBudget` is replaced at the food domain index with an in-memory week; nothing else is faked.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const week = vi.hoisted(() => ({
  state: { budget: null as string | null, kcal: '0', kcalEntries: 0, kj: 0 },
  getWeekProgress: vi.fn(),
  setWeeklyBudget: vi.fn(),
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodBudget: { getWeekProgress: week.getWeekProgress, setWeeklyBudget: week.setWeeklyBudget },
}));

const WEEK_START = '2026-12-07' as CivilDate; // the clock of renderApp is Tuesday 2026-12-08

function setOnline(online: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

beforeEach(() => {
  week.state = { budget: null, kcal: '3500', kcalEntries: 2, kj: 0 };
  week.getWeekProgress.mockReset().mockImplementation(async (weekStart: CivilDate) =>
    ok({
      weekStart,
      budget: week.state.budget
        ? { energyKcal: week.state.budget as Decimal, effectiveFrom: weekStart, revision: 1 }
        : null,
      subtotals: [
        { unit: 'kcal', total: week.state.kcal as Decimal, entryCount: week.state.kcalEntries },
        ...(week.state.kj > 0 ? [{ unit: 'kJ' as const, total: '800' as Decimal, entryCount: week.state.kj }] : []),
      ],
    }),
  );
  week.setWeeklyBudget.mockReset().mockImplementation(async (input: { weekStart: CivilDate; energyKcal: Decimal }) => {
    week.state.budget = input.energyKcal;
    return ok({
      energyKcal: input.energyKcal,
      effectiveFrom: input.weekStart,
      revision: 1,
      weekStart: input.weekStart,
    });
  });
});
afterEach(() => {
  setOnline(true);
  vi.restoreAllMocks();
});

const open = (width: 390 | 1280) => renderApp({ route: '/mancare/obiective', width, account: CLIENT });
const section = () => screen.findByRole('region', { name: t('food.budget.title') });
const input = () => screen.getByRole('textbox', { name: t('food.budget.input') });

describe.each(WIDTHS)('SCR-056 weekly budget at %i px', (width) => {
  test('T-216 no budget yet: the section names the week and says none is set', async () => {
    open(width);
    const budget = await section();
    expect(within(budget).getByText(t('food.budget.intro'))).toBeTruthy();
    expect(
      within(budget).getByText(t('food.budget.week', { date: formatCivilDate(WEEK_START, 'dayMonth') })),
    ).toBeTruthy();
    expect(await within(budget).findByText(t('food.budget.none'))).toBeTruthy();
    expect(week.getWeekProgress).toHaveBeenCalledWith(WEEK_START);
    expect(within(budget).queryByText(/kcal pe zi/)).toBeNull();
  });

  test('T-216 set a budget: one save, then the remaining and per-day figures in ro-RO', async () => {
    const { user } = open(width);
    const budget = await section();
    await within(budget).findByText(t('food.budget.none'));
    await user.type(input(), '14000');
    await user.click(within(budget).getByRole('button', { name: t('food.budget.save') }));
    expect(await within(budget).findByText(t('food.budget.saved'))).toBeTruthy();
    expect(week.setWeeklyBudget).toHaveBeenCalledTimes(1);
    expect(week.setWeeklyBudget.mock.calls[0]?.[0]).toEqual({ weekStart: WEEK_START, energyKcal: '14000' });
    // 14.000 - 3.500 = 10.500 left; today (Tuesday) to Sunday is 6 days: 1.750 a day.
    expect(await within(budget).findByText(t('food.budget.remaining', { value: '10.500' }))).toBeTruthy();
    expect(within(budget).getByText(t('food.budget.perDay', { value: '1.750', days: '6' }))).toBeTruthy();
    expect(within(budget).queryByText(t('food.budget.none'))).toBeNull();
  });

  test('T-216 a decimal comma is read and the per-day figure is rounded once to a whole number', async () => {
    week.state.budget = '10000.5';
    open(width);
    const budget = await section();
    // 10.000,5 - 3.500 = 6.500,5 left; / 6 days = 1.083,4 -> 1.083.
    expect(await within(budget).findByText(t('food.budget.remaining', { value: '6.501' }))).toBeTruthy();
    expect(within(budget).getByText(t('food.budget.perDay', { value: '1.083', days: '6' }))).toBeTruthy();
  });

  test('an over-budget week says by how much and shows no per-day figure; kJ entries are counted apart', async () => {
    week.state = { budget: '3000', kcal: '3500', kcalEntries: 2, kj: 4 };
    open(width);
    const budget = await section();
    expect(await within(budget).findByText(t('food.budget.over', { value: '500' }))).toBeTruthy();
    expect(within(budget).queryByText(/kcal pe zi/)).toBeNull();
    expect(within(budget).getByText(t('food.budget.kj', { count: '4' }))).toBeTruthy();
  });

  test('an invalid value shows its message next to the field and sends nothing', async () => {
    const { user } = open(width);
    const budget = await section();
    await user.type(input(), '-5');
    await user.click(within(budget).getByRole('button', { name: t('food.budget.save') }));
    expect(await within(budget).findByText(t('food.budget.invalid'))).toBeTruthy();
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(week.setWeeklyBudget).not.toHaveBeenCalled();
  });

  test.each([
    ['invalid', { kind: 'invalid', field: 'energyKcal', code: 'negative' }, 'food.budget.invalid'],
    ['unconfirmed', { kind: 'unconfirmed' }, 'food.form.unconfirmed'],
    ['offline answer', { kind: 'offline' }, 'error.offlineWrite'],
    ['other', { kind: 'unauthenticated' }, 'error.generic'],
  ] as const)('a failed save (%s) shows a typed message and the figures do not change', async (_name, error, key) => {
    week.setWeeklyBudget.mockImplementation(async () => err(error));
    const { user } = open(width);
    const budget = await section();
    await within(budget).findByText(t('food.budget.none'));
    await user.type(input(), '14000');
    await user.click(within(budget).getByRole('button', { name: t('food.budget.save') }));
    expect(await within(budget).findByText(t(key))).toBeTruthy();
    expect(within(budget).queryByText(t('food.budget.saved'))).toBeNull();
    expect(within(budget).getByText(t('food.budget.none'))).toBeTruthy();
  });

  test('offline the save shows the offline message and sends nothing', async () => {
    setOnline(false);
    const { user } = open(width);
    const budget = await section();
    await user.type(input(), '14000');
    await user.click(within(budget).getByRole('button', { name: t('food.budget.save') }));
    expect(await within(budget).findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(week.setWeeklyBudget).not.toHaveBeenCalled();
  });

  test('a failed read shows the load message', async () => {
    week.getWeekProgress.mockImplementation(async () => err({ kind: 'offline' }));
    open(width);
    const budget = await section();
    // Other status regions of the section stay mounted, empty.
    await waitFor(() =>
      expect(within(budget).getByText(t('food.budget.loadFailed')).getAttribute('role')).toBe('status'),
    );
  });
});
