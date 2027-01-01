// Task 145 (ADR-051): a chosen amount of an own food is logged from its row and the entry names the food.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { tRecipe } from '@reps/i18n/food-recipe';
import { foodPersonalFoods, foodRecipes, foodServings } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const FOOD = {
  id: 'f1',
  clientId: CLIENT.id,
  revision: 1,
  name: 'Iaurt',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '60',
  proteinPerBasis: '4',
} as unknown as PersonalFood;

describe('SCR-072 logging an own food', () => {
  test('a chosen amount is saved as an entry of today that names the food', async () => {
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([FOOD]));
    vi.spyOn(foodServings, 'listServings').mockImplementation(async () => ok([]));
    const food = fakeFood();
    const saved = vi.spyOn(food, 'saveFoodEntry');
    const { user } = renderApp({ route: '/mancare/alimente-proprii', account: CLIENT, data: { food } });
    const log = await screen.findByRole('button', { name: new RegExp(`^${t('food.form.save')}: Iaurt`) });
    await user.click(log);
    expect(screen.getByText(t('food.personal.portionQuantity.positive'))).toBeTruthy();
    expect(saved).not.toHaveBeenCalled();
    await user.type(screen.getByRole('textbox', { name: new RegExp(`^${t('food.detail.portion')}`) }), '150');
    await user.click(log);
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(saved.mock.calls[0]?.[0]).toMatchObject({
      route: 'manual',
      personalFoodId: 'f1',
      foodName: 'Iaurt',
      basis: 'per_100_g',
      portionQuantity: '150',
      portionMeasure: 'g',
      labelEnergyValue: '60',
      proteinPerBasis: '4',
      journalDate: '2026-12-08',
    });
  });
});

describe('SCR-088 logging a recipe by grams', () => {
  test('the grams of cooked food are saved with the values per 100 g, naming the recipe', async () => {
    const id = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () =>
      ok([{ id, name: 'Pilaf', ingredients: [], batchWeightGrams: '600' } as unknown as Recipe]),
    );
    vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
    vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
    vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () =>
      ok({ energyUnit: 'kcal', energy: '183.3' as Decimal, protein: null, fat: null, carbohydrate: null }),
    );
    const food = fakeFood();
    const saved = vi.spyOn(food, 'saveFoodEntry');
    const { user } = renderApp({ route: `/mancare/reteta/${id}`, account: CLIENT, data: { food } });
    await user.type(await screen.findByRole('textbox', { name: new RegExp(`^${t('food.detail.portion')}`) }), '250');
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t('food.form.save')}: Pilaf`) }));
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    expect(saved.mock.calls[0]?.[0]).toMatchObject({
      recipeId: id,
      basis: 'per_100_g',
      portionQuantity: '250',
      labelEnergyValue: '183.3',
    });
  });
});

// Tasks 927 to 929: the portion log and the amount log hold their own pending operation ids.
describe('SCR-088 an unconfirmed portion log', () => {
  test('a retry repeats its id; an amount log beside it has its own', async () => {
    const id = 'cccccccc-1111-4000-8000-000000000002' as Uuid;
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () =>
      ok([{ id, name: 'Ciorbă', ingredients: [], batchWeightGrams: '600', portions: 2 } as unknown as Recipe]),
    );
    vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () =>
      ok({ portions: 2, energy: '300', energyUnit: 'kcal', protein: null, fat: null, carbohydrate: null } as never),
    );
    vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
    vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () =>
      ok({ energyUnit: 'kcal', energy: '100' as Decimal, protein: null, fat: null, carbohydrate: null }),
    );
    const food = fakeFood();
    const saved = vi.spyOn(food, 'saveFoodEntry').mockImplementation(async () => err({ kind: 'unconfirmed' }));
    const { user } = renderApp({ route: `/mancare/reteta/${id}`, account: CLIENT, data: { food } });
    const portion = await screen.findByRole('button', { name: tRecipe('food.recipe.perPortion.log') });
    await user.click(portion);
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(1));
    await user.click(portion);
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
    await user.type(screen.getByRole('textbox', { name: new RegExp(`^${t('food.detail.portion')}`) }), '250');
    await user.click(screen.getByRole('button', { name: new RegExp(`^${t('food.form.save')}: Ciorbă`) }));
    await waitFor(() => expect(saved).toHaveBeenCalledTimes(3));
    const ids = saved.mock.calls.map(([, opts]) => opts.operationId);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
  });
});
