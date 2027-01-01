// Audit S31 (F-099; C-FO-65; drawings UI-192..UI-195): the recipes tab of SCR-072 and the recipe builder.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodPersonalFoods, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const food = (id: string, name: string, energyUnit: 'kcal' | 'kJ'): PersonalFood =>
  ({ id, name, basis: 'per_100_g', energyUnit, energyValue: '110', revision: 1 }) as unknown as PersonalFood;
const RECIPE = {
  id: ID,
  name: 'Pilaf',
  batchWeightGrams: '600',
  ingredients: [{ foodId: 'f1', grams: '300' }],
  revision: 4,
} as unknown as Recipe;

function stub() {
  const foods = [food('f1', 'Orez', 'kcal'), food('f2', 'Ceapă', 'kJ')];
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([RECIPE]));
  vi.spyOn(foodRecipes, 'listSummaries').mockImplementation(async () =>
    ok([{ recipeId: ID, energyUnit: 'kcal', energy: '183' as Decimal, per: '100g' }]),
  );
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  return vi.spyOn(foodRecipes, 'saveRecipe').mockImplementation(async () => ok(RECIPE));
}

type User = ReturnType<typeof renderApp>['user'];
const field = (key: Parameters<typeof tRecipe>[0]) =>
  screen.findByRole('textbox', { name: new RegExp(`^${tRecipe(key as 'food.recipe.new').replace(/[()]/g, '.')}`) });
const press = async (user: User, key: Parameters<typeof tRecipe>[0]) =>
  user.click(await screen.findByRole('button', { name: tRecipe(key as 'food.recipe.new') }));

async function addIngredient(user: User, foodId: string, grams: string) {
  await press(user, 'food.recipe.builder.addIngredient');
  await user.selectOptions(
    await screen.findByRole('combobox', { name: new RegExp(tRecipe('food.recipe.builder.food')) }),
    foodId,
  );
  await user.type(await field('food.recipe.builder.grams'), grams);
  await press(user, 'food.recipe.builder.add');
}

describe('SCR-072 recipes tab', () => {
  test('lists the recipes with their energy and leads to a new one', async () => {
    stub();
    renderApp({ route: '/mancare/alimente-proprii?tab=retete', account: CLIENT });
    expect(await screen.findByRole('link', { name: 'Pilaf' })).toBeTruthy();
    expect(screen.getByText(tRecipe('food.recipe.list.per100g', { energy: '183 kcal' }))).toBeTruthy();
    expect(screen.getByRole('link', { name: tRecipe('food.recipe.new') })).toBeTruthy();
  });
});

describe('recipe builder', () => {
  test('an empty recipe is refused with a reason per field, and mixed energy units are refused', async () => {
    const save = stub();
    const { user } = renderApp({ route: '/mancare/alimente-proprii?reteta=noua', account: CLIENT });
    await press(user, 'food.recipe.builder.save');
    for (const key of ['nameRequired', 'ingredientsRequired', 'weightPositive'] as const) {
      expect(screen.getByText(tRecipe(`food.recipe.builder.${key}`))).toBeTruthy();
    }
    await user.type(await field('food.recipe.builder.name'), 'Supă');
    await user.type(await field('food.recipe.builder.weight'), '500');
    await addIngredient(user, 'f1', '200');
    await addIngredient(user, 'f2', '100');
    await press(user, 'food.recipe.builder.save');
    expect(screen.getByText(tRecipe('food.recipe.builder.oneUnit'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  test('a new recipe is saved with its lines, weight and portions, then the list shows', async () => {
    const save = stub();
    const { user } = renderApp({ route: '/mancare/alimente-proprii?reteta=noua', account: CLIENT });
    await user.type(await field('food.recipe.builder.name'), 'Pilaf');
    await addIngredient(user, 'f1', '300');
    await user.type(await field('food.recipe.builder.weight'), '600');
    await user.type(await field('food.recipe.builder.portions'), '2');
    await press(user, 'food.recipe.builder.save');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      name: 'Pilaf',
      batchWeightGrams: '600',
      ingredients: [{ foodId: 'f1', grams: '300' }],
      portions: 2,
    });
    expect(await screen.findByRole('link', { name: 'Pilaf' })).toBeTruthy();
  });

  test('editing replaces the recipe at the revision seen', async () => {
    const save = stub();
    const { user } = renderApp({ route: `/mancare/alimente-proprii?reteta=${ID}`, account: CLIENT });
    const name = await field('food.recipe.builder.name');
    await user.clear(name);
    await user.type(name, 'Pilaf nou');
    await press(user, 'food.recipe.builder.save');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({ recipeId: ID, baseRevision: 4, name: 'Pilaf nou', portions: null });
  });

  test('the text of a copied recipe shows for reference, and no save sends it', async () => {
    const save = stub();
    const copy = { ...RECIPE, copiedLines: ['Orez: 300 g'], ingredientLines: null } as unknown as Recipe;
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([copy]));
    const { user } = renderApp({ route: `/mancare/alimente-proprii?reteta=${ID}`, account: CLIENT });
    expect(await screen.findByRole('heading', { name: tRecipe('food.recipe.copiedLines') })).toBeTruthy();
    expect(screen.getByText('Orez: 300 g')).toBeTruthy();
    await press(user, 'food.recipe.builder.save');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(JSON.stringify(save.mock.calls[0]?.[0])).not.toContain('Orez: 300 g');
  });

  test('a refused edit offers to drop the typed values and read the recipe again', async () => {
    const save = stub();
    save.mockImplementation(async () => err({ kind: 'stale_revision' } as never));
    const { user } = renderApp({ route: `/mancare/alimente-proprii?reteta=${ID}`, account: CLIENT });
    const name = await field('food.recipe.builder.name');
    await user.type(name, ' nou');
    await press(user, 'food.recipe.builder.save');
    await user.click(await screen.findByRole('button', { name: t('conflict.drop') }));
    expect(((await field('food.recipe.builder.name')) as HTMLInputElement).value).toBe('Pilaf');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
