// Audit batch B008 (P1-15, P1-16): the conflict panel of the energy-only form, and a replace of an energy-only entry
// after a stale revision: reapply sends the current revision, drop overwrites nothing (BR-020).
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

function seeded() {
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () =>
    ok([{ id: '5107a000-0000-4000-8000-000000000001' as Uuid, label: 'Prânz', position: 1, revision: 1 }]),
  );
  const food = fakeFood();
  const entry = food.seed({
    journalDate: '2026-12-08',
    energyValue: '500',
    route: 'energy_only',
    basis: 'whole_portion',
  });
  return { food, entry };
}

/** The entry as another device leaves it after the form was opened. */
function changeElsewhere(food: FakeFood, id: Uuid) {
  const current = food.entries.get(id);
  if (!current) throw new Error('no entry');
  food.entries.set(id, {
    ...current,
    energyValue: '550' as Decimal,
    labelEnergyValue: '550' as Decimal,
    revision: 2,
  });
}

const sent = (food: FakeFood, name: string) =>
  food.calls.filter((c) => c.name === name).map((c) => c.payload as { baseRevision: number });

describe.each(WIDTHS)('energy-only conflicts at %i px', (width) => {
  const open = (route: string, food: FakeFood) => renderApp({ route, width, account: CLIENT, data: { food } });
  const value = (name: string) => screen.getByRole('textbox', { name }) as HTMLInputElement;

  const editStale = async () => {
    const { food, entry } = seeded();
    const { user } = open(`/mancare/intrare/${entry.id}/editeaza`, food);
    const field = await screen.findByRole('textbox', { name: t('food.energy.value') });
    await user.clear(field);
    await user.type(field, '600');
    changeElsewhere(food, entry.id);
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByText(`550 ${t('food.unit.kcal')}`)).toBeTruthy();
    expect(food.entries.get(entry.id)?.energyValue).toBe('550');
    return { food, entry, user };
  };

  test('edit: reapply sends the current revision with my value', async () => {
    const { food, entry, user } = await editStale();
    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(food.entries.get(entry.id)?.energyValue).toBe('600'));
    expect(sent(food, 'reviseFoodEntry').map((r) => r.baseRevision)).toEqual([1, 2]);
  });

  test('edit: drop shows the current value and writes nothing', async () => {
    const { food, entry, user } = await editStale();
    await user.click(screen.getByRole('button', { name: t('conflict.drop') }));
    expect(screen.queryByText(t('conflict.title'))).toBeNull();
    expect(value(t('food.energy.value')).value).toBe('550');
    expect(sent(food, 'reviseFoodEntry')).toHaveLength(1);
    expect(food.entries.get(entry.id)).toMatchObject({ energyValue: '550', revision: 2 });
  });

  const replaceStale = async () => {
    const { food, entry } = seeded();
    const { user } = open(`/mancare/adauga?inlocuieste=${entry.id}`, food);
    await screen.findByText(t('food.form.replaces', { date: '8 dec.' }));
    await user.type(value(t('food.form.value')), '250');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(value(t('food.form.portion')), '200');
    changeElsewhere(food, entry.id);
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(food.entries.get(entry.id)?.replacedBy).toBeNull();
    return { food, entry, user };
  };

  test('replace: reapply sends the current revision and replaces the entry once', async () => {
    const { food, entry, user } = await replaceStale();
    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(food.entries.get(entry.id)?.replacedBy).not.toBeNull());
    expect(sent(food, 'replaceEnergyOnlyEntry').map((r) => r.baseRevision)).toEqual([1, 2]);
    expect(food.entries.size).toBe(2);
  });

  test('replace: drop empties the form and leaves the entry as it is', async () => {
    const { food, entry, user } = await replaceStale();
    await user.click(screen.getByRole('button', { name: t('conflict.drop') }));
    expect(screen.queryByText(t('conflict.title'))).toBeNull();
    expect(value(t('food.form.value')).value).toBe('');
    expect(food.entries.get(entry.id)).toMatchObject({ energyValue: '550', replacedBy: null });
    expect(food.entries.size).toBe(1);
  });
});
