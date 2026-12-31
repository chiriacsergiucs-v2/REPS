// SCR-063 Weekly summary (RT-39, Task 221) at 390 and 1280 px: a week with food and sessions shows the energy lines and
// the counts; a week with no data shows the empty state; previous and next week change the range; the next week is
// blocked on the current week; a failed read shows its own message. The two week views are replaced at the domain
// index (the screen reads them through `foodWeekReads` and `strengthWeekReads`); nothing else is faked.
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';

const reads = vi.hoisted(() => ({
  food: { getWeekTotals: vi.fn() },
  strength: { getWeekSummary: vi.fn() },
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodWeekReads: reads.food,
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  strengthWeekReads: reads.strength,
}));

const THIS_WEEK = '2026-12-07' as CivilDate; // the clock of renderApp is Tuesday 2026-12-08
const PREVIOUS_WEEK = '2026-11-30' as CivilDate;

const foodWeek = (weekStart: CivilDate) => ({
  weekStart,
  lines: [{ unit: 'kcal' as const, totalUnrounded: '1850.4' as Decimal, entryCount: 12 }],
});
const strengthWeek = (weekStart: CivilDate) => ({ weekStart, sessionCount: 3, setCount: 24, repCount: 196 });
const noFood = (weekStart: CivilDate) => ({ weekStart, lines: [] });

beforeEach(() => {
  reads.food.getWeekTotals.mockReset().mockImplementation(async (week: CivilDate) => ok(foodWeek(week)));
  reads.strength.getWeekSummary.mockReset().mockImplementation(async (week: CivilDate) => ok(strengthWeek(week)));
});
afterEach(() => vi.restoreAllMocks());

const open = (width: 390 | 1280) => renderApp({ route: '/saptamana', width, account: CLIENT });
const rangeOf = (weekStart: CivilDate, to: CivilDate) =>
  t('weekly.range', { from: formatCivilDate(weekStart, 'dayMonth'), to: formatCivilDate(to, 'short') });

describe.each(WIDTHS)('SCR-063 at %i px', (width) => {
  test('T-194 a week with food and sessions shows the energy line, the counts and the range', async () => {
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('weekly.title') })).toBeTruthy();
    expect(await screen.findByText(/Energie înregistrată 1\.850 kcal · 12 intrări/)).toBeTruthy();
    expect(screen.getByText('3 antrenamente')).toBeTruthy();
    expect(screen.getByText('24 de seturi')).toBeTruthy();
    expect(screen.getByText('196 de repetări')).toBeTruthy();
    expect(screen.getByText(rangeOf(THIS_WEEK, '2026-12-13' as CivilDate))).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('weekly.food.heading') })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: t('weekly.strength.heading') })).toBeTruthy();
    expect(reads.food.getWeekTotals).toHaveBeenCalledWith(THIS_WEEK);
    expect(reads.strength.getWeekSummary).toHaveBeenCalledWith(THIS_WEEK);
    expect(screen.queryByText(t('weekly.empty'))).toBeNull();
    expectHeadingOutline();
  });

  test('T-194 a week with no data shows the empty state and no section', async () => {
    reads.food.getWeekTotals.mockImplementation(async (week: CivilDate) => ok(noFood(week)));
    reads.strength.getWeekSummary.mockImplementation(async () => ok(null));
    open(width);
    expect(await screen.findByText(t('weekly.empty'))).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: t('weekly.food.heading') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('weekly.picture.save') })).toBeNull();
  });

  test('previous and next week change the range and the week that is read', async () => {
    const { user } = open(width);
    await screen.findByText(/12 intrări/);
    await user.click(screen.getByRole('button', { name: t('weekly.previous') }));
    expect(await screen.findByText(rangeOf(PREVIOUS_WEEK, '2026-12-06' as CivilDate))).toBeTruthy();
    await waitFor(() => expect(reads.food.getWeekTotals).toHaveBeenLastCalledWith(PREVIOUS_WEEK));
    expect(reads.strength.getWeekSummary).toHaveBeenLastCalledWith(PREVIOUS_WEEK);
    await user.click(screen.getByRole('button', { name: t('weekly.next') }));
    expect(await screen.findByText(rangeOf(THIS_WEEK, '2026-12-13' as CivilDate))).toBeTruthy();
    await waitFor(() => expect(reads.food.getWeekTotals).toHaveBeenLastCalledWith(THIS_WEEK));
  });

  test('the next week is blocked on the current week, with its reason, and reads nothing', async () => {
    const { user } = open(width);
    await screen.findByText(/12 intrări/);
    const next = screen.getByRole('button', { name: t('weekly.next') });
    expect(next.getAttribute('aria-disabled')).toBe('true');
    const calls = reads.food.getWeekTotals.mock.calls.length;
    await user.click(next);
    expect(reads.food.getWeekTotals.mock.calls).toHaveLength(calls);
    expect(screen.getAllByText(t('weekly.thisWeek')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: t('weekly.previous') }));
    await screen.findByText(rangeOf(PREVIOUS_WEEK, '2026-12-06' as CivilDate));
    expect(screen.getByRole('button', { name: t('weekly.next') }).getAttribute('aria-disabled')).not.toBe('true');
  });

  test('a failed food read shows its own message in the food part and the counts stay', async () => {
    reads.food.getWeekTotals.mockImplementation(async () => err({ kind: 'offline' }));
    open(width);
    const food = await screen.findByRole('region', { name: t('weekly.food.heading') });
    expect(within(food).getByRole('alert').textContent).toBe(t('weekly.loadFailed'));
    const strength = screen.getByRole('region', { name: t('weekly.strength.heading') });
    expect(within(strength).getByText('3 antrenamente')).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('weekly.picture.save') })).toBeNull();
  });

  test('a failed strength read shows its own message in the strength part', async () => {
    reads.strength.getWeekSummary.mockImplementation(async () => err({ kind: 'offline' }));
    open(width);
    const strength = await screen.findByRole('region', { name: t('weekly.strength.heading') });
    expect(within(strength).getByRole('alert').textContent).toBe(t('weekly.loadFailed'));
    expect(screen.getByRole('region', { name: t('weekly.food.heading') })).toBeTruthy();
  });
});

test('a screen left open into the next week shows that week when the app comes back to the front', async () => {
  let now = '2026-12-08T10:00:00.000Z';
  renderApp({ route: '/saptamana', account: CLIENT, clock: () => now });
  expect(await screen.findByText(rangeOf(THIS_WEEK, '2026-12-13' as CivilDate))).toBeTruthy();
  now = '2026-12-15T10:00:00.000Z';
  act(() => void window.dispatchEvent(new Event('focus')));
  expect(await screen.findByText(rangeOf('2026-12-14' as CivilDate, '2026-12-20' as CivilDate))).toBeTruthy();
});
