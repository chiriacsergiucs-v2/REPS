// Task 231 (F-103 Meal category reassignment): the meal picker of the entry view reads the meals again when the
// connection is back after a read that failed offline, and only then (ADR-010; native is tested in apps/mobile).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const LUNCH: MealSlot = {
  id: '5107a000-0000-4000-8000-000000000002' as Uuid,
  label: 'Prânz',
  position: 1,
  revision: 1,
};

function openEntry(failure: 'offline' | 'unconfirmed') {
  const food = fakeFood();
  const entry = food.seed({ journalDate: '2026-12-08', energyValue: '150', foodName: 'Iaurt' });
  const list = vi.spyOn(foodMealSlots, 'listMealSlots').mockResolvedValue(ok([LUNCH]));
  list.mockResolvedValueOnce(err({ kind: failure }));
  const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  renderApp({ route: `/mancare/intrare/${entry.id}`, account: CLIENT, data: { food } });
  const reconnect = () => {
    onLine.mockReturnValue(true);
    window.dispatchEvent(new Event('online'));
  };
  return { list, reconnect };
}

const retry = () => screen.findByRole('button', { name: t('action.retry') });

describe('meal picker on reconnect', () => {
  test('a slot read that failed offline runs again and offers the meals', async () => {
    const { list, reconnect } = openEntry('offline');
    await retry();
    expect(screen.queryByRole('radio', { name: 'Prânz' })).toBeNull();
    expect(list).toHaveBeenCalledTimes(1);
    reconnect();
    expect(await screen.findByRole('radio', { name: 'Prânz' })).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
  });

  test('another failure waits for the retry button', async () => {
    const { list, reconnect } = openEntry('unconfirmed');
    await retry();
    reconnect();
    await waitFor(() => expect(screen.queryByText(t('banner.offline'))).toBeNull());
    expect(list).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('radio', { name: 'Prânz' })).toBeNull();
    (await retry()).click();
    expect(await screen.findByRole('radio', { name: 'Prânz' })).toBeTruthy();
    expect(list).toHaveBeenCalledTimes(2);
  });
});
