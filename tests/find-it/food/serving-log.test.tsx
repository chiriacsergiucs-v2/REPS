// Task 194 (F-030): the per-serving "Adaugă în jurnal" button of SCR-072 makes the same entry as typing the serving's
// grams; a double press and a retry after a lost answer write once; offline sends nothing. The F-030-off case is in
// catchup-personal-foods.test.tsx.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { PersonalFood, Serving } from '@reps/domain-food';
import { ok } from '@reps/shared/result';
import { foodPersonalFoods, foodServings } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const FOOD = {
  id: 'f1',
  clientId: CLIENT.id,
  revision: 1,
  name: 'Ovăz',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '380',
} as unknown as PersonalFood;
const SERVING = { id: 's1', clientId: CLIENT.id, revision: 1, foodId: 'f1', name: 'cană', grams: '50' };

const saveName = (item: string) => t('a11y.itemAction', { action: t('food.form.save'), item });

describe.each(WIDTHS)('F-030 logging one serving at %i px', (width) => {
  const open = (food: FakeFood) => {
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([FOOD]));
    vi.spyOn(foodServings, 'listServings').mockImplementation(async () => ok([SERVING as unknown as Serving]));
    return renderApp({ route: '/mancare/alimente-proprii', width, account: CLIENT, data: { food } });
  };
  const serving = () => screen.findByRole('button', { name: saveName('Ovăz, cană') });
  const saves = (food: FakeFood) => food.calls.filter((c) => c.name === 'saveFoodEntry');

  test('the entry and its energy equal those of typing the grams', async () => {
    const food = fakeFood();
    const { user } = open(food);
    await user.click(await serving());
    await waitFor(() => expect(food.entries.size).toBe(1));
    await user.type(screen.getByRole('textbox', { name: new RegExp(`^${t('food.detail.portion')}`) }), '50');
    await user.click(screen.getByRole('button', { name: saveName('Ovăz') }));
    await waitFor(() => expect(food.entries.size).toBe(2));
    const [byServing, byGrams] = saves(food);
    expect(byServing?.payload).toEqual(byGrams?.payload);
    expect([...food.entries.values()].map((e) => e.energyValue)).toEqual(['190', '190']);
  });

  test('a double press sends one command', async () => {
    const food = fakeFood();
    const real = food.saveFoodEntry.bind(food);
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const save = vi.spyOn(food, 'saveFoodEntry').mockImplementation(async (input, opts) => {
      await held;
      return real(input, opts);
    });
    const { user } = open(food);
    await user.dblClick(await serving());
    release();
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(1);
    expect(food.entries.size).toBe(1);
  });

  test('a lost answer is retried with the same operation id and written once', async () => {
    const food = fakeFood();
    food.dropAcks = 1;
    const { user } = open(food);
    await user.click(await serving());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(await serving());
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    expect(saves(food)).toHaveLength(2);
    expect(saves(food)[1]?.operationId).toBe(saves(food)[0]?.operationId);
    expect(food.entries.size).toBe(1);
  });

  test('offline nothing is sent and the reason is said', async () => {
    const food = fakeFood();
    const { user } = open(food);
    const button = await serving();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(button);
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(saves(food)).toHaveLength(0);
  });
});
