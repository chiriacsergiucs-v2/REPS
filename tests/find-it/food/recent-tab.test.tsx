// Task 263 (F-102): a pick on the add screen's recent tab keeps the date and the meal the screen was opened with, and
// moves the focus to the heading of the copy form.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodMealSlots, foodRecent } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const SLOT = '5107a000-0000-4000-8000-000000000002' as Uuid;

describe.each(WIDTHS)('recent tab at %i px', (width) => {
  test('the pick keeps date and meal, focuses the heading and saves a copy there', async () => {
    vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () =>
      ok([{ id: SLOT, label: 'Prânz', position: 1, revision: 1 }]),
    );
    const food = fakeFood();
    const source = food.seed({
      journalDate: '2026-12-01',
      energyValue: '90',
      labelEnergyValue: '60' as never,
      foodName: 'Iaurt',
      basis: 'per_100_g',
      portionQuantity: '150' as never,
      portionMeasure: 'g',
    });
    vi.spyOn(foodRecent, 'getRecentEntries').mockImplementation(async () => ok([source]));
    const { user } = renderApp({
      route: `/mancare/adauga?data=2026-12-05&masa=${SLOT}`,
      width,
      account: CLIENT,
      data: { food },
    });
    await user.click(await screen.findByRole('radio', { name: tFoodMarks('food.add.recent') }));
    await user.click(await screen.findByRole('button', { name: 'Iaurt' }));
    const heading = await screen.findByRole('heading', { level: 1, name: t('food.form.title.copy') });
    await waitFor(() => expect(document.activeElement).toBe(heading));
    const query = new URLSearchParams(window.location.search);
    expect(query.get('copiaza')).toBe(source.id);
    expect(query.get('data')).toBe('2026-12-05');
    expect(query.get('masa')).toBe(SLOT);
    await waitFor(() =>
      expect((screen.getByRole('textbox', { name: t('food.form.value') }) as HTMLInputElement).value).toBe('60'),
    );
    expect(((await screen.findByRole('radio', { name: 'Prânz' })) as HTMLInputElement).checked).toBe(true);
    await user.click(screen.getByRole('button', { name: t('food.form.saveTo', { meal: 'Prânz' }) }));
    await waitFor(() => expect(food.entries.size).toBe(2));
    expect(food.calls.find((c) => c.name === 'saveFoodEntry')?.payload).toMatchObject({
      route: 'copy',
      copiedFrom: source.id,
      journalDate: '2026-12-05',
      mealSlotId: SLOT,
    });
  });
});
