// FoodDaySummary (SCR-010): when the date changes while offline, the previous day's totals are not shown as today's.
import { act, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeFood } from '../../find-it/fakes/food.ts';
import { CLIENT, renderApp } from '../../find-it/setup.tsx';
import '../../find-it/modules/all.ts';

test('offline after midnight shows "not loaded", not yesterday\'s totals', async () => {
  const food = fakeFood();
  food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: 'Iaurt' });
  let instant = '2026-12-08T10:00:00.000Z';
  renderApp({ route: '/jurnal', account: CLIENT, data: { food }, clock: () => instant });
  const region = () => screen.getByRole('region', { name: t('journal.food.heading') });
  await screen.findByRole('region', { name: t('journal.food.heading') });
  await screen.findByText(/90\s*kcal/);

  food.offline = true;
  instant = '2026-12-09T10:00:00.000Z';
  act(() => void window.dispatchEvent(new Event('focus')));

  expect(await screen.findByText(t('food.day.offlineNotLoaded'))).toBeTruthy();
  expect(region().textContent).not.toMatch(/90\s*kcal/);
});
