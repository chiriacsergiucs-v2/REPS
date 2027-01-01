// UI audit B2 and audit B038: the chosen trends range is kept in the address, an error of one day does not follow to the
// next, and a failed goals read can be retried.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import { href } from '../../../apps/web/src/app/router.tsx';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/all.ts';

const reads = vi.hoisted(() => ({ getDailySeries: vi.fn(), getNutrientSeries: vi.fn() }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  foodSeriesReads: reads,
}));

beforeEach(() => {
  reads.getDailySeries.mockReset().mockImplementation(async () => ok([]));
  reads.getNutrientSeries.mockReset().mockImplementation(async () => ok([]));
});

const chip = (days: 7 | 30 | 90) => screen.findByRole('button', { name: t(`charts.range.${days}`) });

describe('the trends range', () => {
  const route = '/mancare/tendinte';
  test('is read from the address and written back without a new history step', async () => {
    const { user } = renderApp({ route: `${route}?zile=30`, account: CLIENT });
    expect((await chip(30)).getAttribute('aria-pressed')).toBe('true');
    const steps = window.history.length;
    await user.click(await chip(7));
    await waitFor(() => expect(window.location.search).toBe('?zile=7'));
    expect(window.location.pathname).toBe(href(route));
    expect(window.history.length).toBe(steps);
    expect((await chip(7)).getAttribute('aria-pressed')).toBe('true');
  });
});

describe('state of the food screens', () => {
  test('a failed delete says so on its day only', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: '/mancare/2026-12-08', account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('food.entry.menu', { name: 'Măr' }) }));
    food.offline = true;
    await user.click(screen.getByRole('menuitem', { name: t('action.delete') }));
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.delete') }));
    const filled = () =>
      screen
        .queryAllByRole('alert')
        .map((alert) => alert.textContent)
        .filter(Boolean);
    await waitFor(() => expect(filled()).not.toEqual([]));
    const said = filled();
    food.offline = false;
    await user.click(screen.getByRole('button', { name: t('date.nextDay') }));
    await waitFor(() => expect(window.location.pathname).toBe(href('/mancare/2026-12-09')));
    for (const text of said) expect(filled()).not.toContain(text);
  });

  test('a failed goals read offers a retry that shows the goals section', async () => {
    const food = fakeFood();
    const read = food.getGoals.bind(food);
    let failures = 1;
    food.getGoals = async () => (failures-- > 0 ? err({ kind: 'offline' }) : read());
    const { user } = renderApp({ route: '/mancare/obiective', account: CLIENT, data: { food } });
    const section = await screen.findByRole('region', { name: t('food.goals.daily') });
    await user.click(await within(section).findByRole('button', { name: t('action.retry') }));
    expect(await within(section).findByText(t('food.goals.none'))).toBeTruthy();
    expect(within(section).queryByRole('button', { name: t('action.retry') })).toBeNull();
  });
});
