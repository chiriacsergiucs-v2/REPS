// P5-78: the History range (SCR-065) and the weekly summary week (SCR-063) are read from and written to the URL, the
// pressed button keeps the focus, and a missing, unreadable or future value shows the default.
import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { ok } from '@reps/shared/result';
import { CLIENT, renderApp } from '../setup.tsx';

const reads = vi.hoisted(() => ({
  foodSeries: { getDailySeries: vi.fn(), getNutrientSeries: vi.fn() },
  strengthSeries: { getDailySeries: vi.fn() },
  foodWeek: { getWeekTotals: vi.fn() },
  strengthWeek: { getWeekSummary: vi.fn() },
}));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads.foodSeries,
  foodWeekReads: reads.foodWeek,
}));
vi.mock('../../../apps/web/src/domains/strength/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  strengthSeriesReads: reads.strengthSeries,
  strengthWeekReads: reads.strengthWeek,
}));

beforeEach(() => {
  reads.foodSeries.getDailySeries.mockReset().mockImplementation(async () => ok([]));
  reads.strengthSeries.getDailySeries.mockReset().mockImplementation(async () => ok([]));
  reads.foodWeek.getWeekTotals.mockReset().mockImplementation(async (weekStart) => ok({ weekStart, lines: [] }));
  reads.strengthWeek.getWeekSummary.mockReset().mockImplementation(async () => ok(null));
});

const open = (route: string) => renderApp({ route, account: CLIENT });
const appPath = () => `${window.location.pathname}${window.location.search}`;
const pressed = (name: string) => String(screen.getByRole<HTMLInputElement>('radio', { name }).checked);

describe('SCR-065 range in the URL', () => {
  test('the URL names the range on load', async () => {
    open('/istoric?zile=30');
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    expect(pressed(t('charts.range.30'))).toBe('true');
    await waitFor(() => expect(reads.foodSeries.getDailySeries).toHaveBeenLastCalledWith('2026-11-09', '2026-12-08'));
  });

  test('a choice writes the URL without a new history entry and keeps the focus on the choice', async () => {
    const { user } = open('/istoric');
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    const entries = window.history.length;
    const chip = screen.getByRole('radio', { name: t('charts.range.90') });
    await user.click(chip);
    await waitFor(() => expect(appPath()).toBe('/istoric?zile=90'));
    expect(window.history.length).toBe(entries);
    expect(document.activeElement).toBe(chip);
    expect(pressed(t('charts.range.90'))).toBe('true');
  });

  test('leaving and going back keeps the chosen range', async () => {
    const { user } = open('/istoric');
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    await user.click(screen.getByRole('radio', { name: t('charts.range.30') }));
    await waitFor(() => expect(appPath()).toBe('/istoric?zile=30'));
    await user.click(screen.getByRole('link', { name: t('nav.account') }));
    await screen.findByRole('heading', { level: 1, name: t('account.title') });

    window.history.back();

    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    expect(appPath()).toBe('/istoric?zile=30');
    expect(pressed(t('charts.range.30'))).toBe('true');
  });

  test.each(['abc', '365', ''])('the unreadable range "%s" shows 7 days', async (value) => {
    open(`/istoric?zile=${value}`);
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    expect(pressed(t('charts.range.7'))).toBe('true');
  });
});

describe('SCR-063 week in the URL', () => {
  test('any day of a past week names that week', async () => {
    open('/saptamana?saptamana=2026-12-03');
    await waitFor(() => expect(reads.foodWeek.getWeekTotals).toHaveBeenLastCalledWith('2026-11-30'));
  });

  test('"previous" writes the week to the URL and keeps the focus on the button', async () => {
    const { user } = open('/saptamana');
    const previous = await screen.findByRole('button', { name: t('weekly.previous') });
    await user.click(previous);
    await waitFor(() => expect(appPath()).toBe('/saptamana?saptamana=2026-11-30'));
    expect(document.activeElement).toBe(previous);
  });

  test.each(['nu-e-data', '2027-01-04'])('the unreadable or future week "%s" shows this week', async (value) => {
    open(`/saptamana?saptamana=${value}`);
    await waitFor(() => expect(reads.foodWeek.getWeekTotals).toHaveBeenLastCalledWith('2026-12-07'));
    expect(screen.getByRole('button', { name: t('weekly.next') }).getAttribute('aria-disabled')).toBe('true');
  });
});
