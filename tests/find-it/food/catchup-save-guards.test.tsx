// Test catch-up for Task 773 (after an unauthenticated answer an edit then Save sends the new payload) and Task 774
// (a double press on water, target or goal sends one command); the rows of planning/test-gaps.md.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

/** Holds every answer of one fake command until `release` is called. */
function holdAnswers() {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    release = () => resolve();
  });
  return { gate, release: () => release() };
}

describe.each(WIDTHS)('Task 773 and Task 774 at %i px', (width) => {
  const energyForm = async () => {
    const food = fakeFood();
    const save = food.saveFoodEntry.bind(food);
    const sent: { payload: unknown; operationId: string }[] = [];
    let signedOut = true;
    food.saveFoodEntry = async (input, opts) => {
      sent.push({ payload: input, operationId: opts.operationId });
      return signedOut ? err({ kind: 'unauthenticated' }) : save(input, opts);
    };
    const { user } = renderApp({ route: '/mancare/energie?data=2026-12-08', width, account: CLIENT, data: { food } });
    const value = await screen.findByRole('textbox', { name: t('food.energy.value') });
    await user.type(value, '500');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('checkbox', { name: t('food.energy.confirm') }));
    const press = () => user.click(screen.getByRole('button', { name: t('food.form.save') }));
    await press();
    expect(await screen.findByText(t('auth.expired'))).toBeTruthy();
    return { user, value, press, sent, food, signIn: () => (signedOut = false) };
  };

  test('after "sign in again" an edited value is what the next Save sends, under a new operation id', async () => {
    const { user, value, press, sent, food, signIn } = await energyForm();
    signIn();
    await user.clear(value);
    await user.type(value, '650');
    await press();
    await waitFor(() => expect(food.entries.size).toBe(1));
    expect([...food.entries.values()][0]?.energyValue).toBe('650');
    expect(sent[1]?.payload).toMatchObject({ labelEnergyValue: '650' });
    expect(sent[1]?.operationId).not.toBe(sent[0]?.operationId);
  });

  test('an unchanged form resends the held operation id after "sign in again"', async () => {
    const { press, sent, food, signIn } = await energyForm();
    signIn();
    await press();
    await waitFor(() => expect(food.entries.size).toBe(1));
    expect(sent[1]?.operationId).toBe(sent[0]?.operationId);
  });

  test('a double press on the water quick add sends one command', async () => {
    const food = fakeFood();
    const { gate, release } = holdAnswers();
    const save = food.saveWaterEntry.bind(food);
    const spy = vi.fn(async (...args: Parameters<typeof save>) => {
      await gate;
      return save(...args);
    });
    food.saveWaterEntry = spy;
    const { user } = renderApp({ route: '/mancare/2026-12-08', width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.water.empty'));
    const quick = screen.getByRole('button', { name: t('food.water.quick', { ml: '250' }) });
    await user.dblClick(quick);
    await user.click(screen.getByRole('button', { name: t('food.water.quick', { ml: '500' }) }));
    expect(spy).toHaveBeenCalledTimes(1);
    release();
    expect(await screen.findByText(t('food.water.total', { ml: '250' }))).toBeTruthy();
    expect(food.water.size).toBe(1);
  });

  test('a double press on "add target" sends one command', async () => {
    const food = fakeFood();
    const { gate, release } = holdAnswers();
    const save = food.saveNutrientTarget.bind(food);
    const spy = vi.fn(async (...args: Parameters<typeof save>) => {
      await gate;
      return save(...args);
    });
    food.saveNutrientTarget = spy;
    const { user } = renderApp({ route: '/mancare/obiective', width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.targets.empty'));
    await user.click(screen.getByRole('radio', { name: t('food.nutrient.fibre') }));
    await user.type(screen.getByLabelText(t('food.targets.amount')), '30');
    await user.dblClick(screen.getByRole('button', { name: t('food.targets.add') }));
    expect(spy).toHaveBeenCalledTimes(1);
    release();
    expect(await screen.findByText(t('food.targets.saved'))).toBeTruthy();
    expect(food.targets).toHaveLength(1);
  });

  test('a double press on "save goal" sends one command', async () => {
    const food = fakeFood();
    const { gate, release } = holdAnswers();
    const save = food.saveGoal.bind(food);
    const spy = vi.fn(async (...args: Parameters<typeof save>) => {
      await gate;
      return save(...args);
    });
    food.saveGoal = spy;
    const { user } = renderApp({ route: '/mancare/obiective', width, account: CLIENT, data: { food } });
    await screen.findByText(t('food.goals.none'));
    await user.type(screen.getByLabelText(t('food.goals.energy')), '2000');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.dblClick(screen.getByRole('button', { name: t('food.goals.save') }));
    expect(spy).toHaveBeenCalledTimes(1);
    release();
    expect(await screen.findByText(t('food.goals.saved'))).toBeTruthy();
    expect(food.goals).toHaveLength(1);
  });
});
