// Batch t4: Back keeps the History range and the weekly week (P5-78), Back restores the scroll position, and the add
// screen's tab is kept in the address (UI audit B2).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { ok } from '@reps/shared/result';
import { foodRecent } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';

beforeEach(() => {
  vi.spyOn(foodRecent, 'getRecentEntries').mockImplementation(async () => ok([]));
});
afterEach(() => vi.restoreAllMocks());

const appPath = () => `${window.location.pathname}${window.location.search}`;
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed');
const accountLink = () => screen.getByRole('link', { name: t('nav.account') });
const atAccount = () => screen.findByRole('heading', { level: 1, name: t('account.title') });

describe('Back to a view picked in the address', () => {
  test('the History range is still the chosen one after Back', async () => {
    const { user } = renderApp({ route: '/istoric', account: CLIENT });
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    await user.click(screen.getByRole('button', { name: t('charts.range.90') }));
    await waitFor(() => expect(appPath()).toBe('/istoric?zile=90'));
    await user.click(accountLink());
    await atAccount();
    window.history.back();
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    expect(appPath()).toBe('/istoric?zile=90');
    expect(pressed(t('charts.range.90'))).toBe('true');
  });

  test('the weekly week is still the chosen one after Back', async () => {
    const { user } = renderApp({ route: '/saptamana', account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('weekly.previous') }));
    await waitFor(() => expect(appPath()).toBe('/saptamana?saptamana=2026-11-30'));
    await user.click(accountLink());
    await atAccount();
    window.history.back();
    await screen.findByRole('button', { name: t('weekly.previous') });
    expect(appPath()).toBe('/saptamana?saptamana=2026-11-30');
  });
});

describe('scroll position', () => {
  const scrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
  afterEach(() => {
    if (scrollY) Object.defineProperty(window, 'scrollY', scrollY);
    Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  });

  test('Back returns to where the screen was left', async () => {
    const { user } = renderApp({ route: '/istoric', account: CLIENT });
    await screen.findByRole('heading', { level: 1, name: t('charts.title') });
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => 400 });
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => 5000 });
    await user.click(accountLink());
    await atAccount();
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    window.history.back();
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 400));
  });
});

describe('the add screen tab in the address', () => {
  const recent = () => screen.findByRole<HTMLInputElement>('radio', { name: tFoodMarks('food.add.recent') });

  test('a pick writes the tab without a history entry, and a reload keeps it', async () => {
    const food = fakeFood();
    const first = renderApp({ route: '/mancare/adauga?data=2026-12-08', account: CLIENT, data: { food } });
    const radio = await recent();
    const steps = window.history.length;
    await first.user.click(radio);
    await waitFor(() => expect(new URLSearchParams(window.location.search).get('fila')).toBeTruthy());
    expect(new URLSearchParams(window.location.search).get('data')).toBe('2026-12-08');
    expect(window.history.length).toBe(steps);
    const address = appPath();
    first.unmount();
    renderApp({ route: address, account: CLIENT, data: { food } });
    expect((await recent()).checked).toBe(true);
  });
});
