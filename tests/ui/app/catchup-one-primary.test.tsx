// UI audit B4: one solid button per screen, also with widgets in edit mode, on the workouts screen and while a save
// conflict asks. The solid style is a class, so this is a ui test rather than find-it.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tWidgets } from '@reps/i18n/widgets';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodMealSlots } from '@reps/domain-food';
import { fakeFood } from '../../find-it/fakes/food.ts';
import { CLIENT, renderApp } from '../../find-it/setup.tsx';
import '../../find-it/modules/all.ts';

afterEach(() => vi.restoreAllMocks());

const slot = () =>
  vi
    .spyOn(foodMealSlots, 'listMealSlots')
    .mockImplementation(async () =>
      ok([{ id: '5107a000-0000-4000-8000-000000000001' as Uuid, label: 'Prânz', position: 1, revision: 1 }]),
    );
const solid = () => Array.from(document.querySelectorAll('.btn--primary'), (el) => el.textContent);

describe('one solid button per screen', () => {
  test('the goals screen', async () => {
    slot();
    renderApp({ route: '/mancare/obiective', account: CLIENT });
    await screen.findByText(t('food.goals.none'));
    await screen.findByText(t('food.targets.empty'));
    await waitFor(() => expect(solid()).toEqual([t('food.goals.save')]));
  });

  test('the workouts screen keeps its widgets quiet', async () => {
    renderApp({ route: '/antrenamente', account: CLIENT });
    await screen.findByRole('button', { name: t('journal.startWorkout') });
    await screen.findByText(t('workouts.empty'));
    await waitFor(() => expect(solid()).toEqual([t('journal.startWorkout')]));
  });

  test('the client home in edit mode has only "done" solid', async () => {
    const { user } = renderApp({ route: '/jurnal', account: CLIENT });
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await screen.findByRole('button', { name: tWidgets('dashboard.done') });
    await waitFor(() => expect(solid()).toEqual([tWidgets('dashboard.done')]));
  });

  test('an energy-only conflict: the save turns quiet and reapply is the solid one', async () => {
    slot();
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '500',
      route: 'energy_only',
      basis: 'whole_portion',
    });
    const { user } = renderApp({
      route: `/mancare/intrare/${entry.id}/editeaza`,
      account: CLIENT,
      data: { food },
    });
    const field = await screen.findByRole('textbox', { name: t('food.energy.value') });
    await waitFor(() => expect(solid()).toEqual([t('action.saveChanges')]));
    await user.clear(field);
    await user.type(field, '600');
    const current = food.entries.get(entry.id);
    if (!current) throw new Error('no entry');
    food.entries.set(entry.id, { ...current, energyValue: '550' as Decimal, revision: 2 });
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    await screen.findByText(t('conflict.title'));
    await waitFor(() => expect(solid()).toEqual([t('conflict.reapply')]));
  });
});
