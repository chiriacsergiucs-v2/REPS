// SCR-088 (goal all-fix batch 6): one portion is logged once on a retry, a recipe without portions offers no log, a
// recipe that is not the person's is not found, and kJ values are logged and named as kJ.
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { Recipe, RecipeNutrition } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const values = (over: Partial<Record<keyof RecipeNutrition, unknown>> = {}) =>
  ({
    portions: 4,
    energyUnit: 'kcal',
    energy: '250',
    protein: '10',
    fat: null,
    carbohydrate: null,
    ...over,
  }) as unknown as RecipeNutrition;

function open(nutrition: RecipeNutrition, width: Width, recipes: unknown[] = []) {
  const recipe = { id: ID, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], sourceUrl: null, revision: 1 };
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () =>
    ok((recipes.length ? recipes : [recipe]) as unknown as Recipe[]),
  );
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(nutrition));
  vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
  const food = fakeFood();
  const save = vi.spyOn(food, 'saveFoodEntry');
  return { save, ...renderApp({ route: `/mancare/reteta/${ID}`, account: CLIENT, width, data: { food } }) };
}

const log = () => screen.findByRole('button', { name: tRecipe('food.recipe.perPortion.log') });

describe.each(WIDTHS)('SCR-088 at %i px', (width) => {
  test('a retry after an unconfirmed answer sends the same entry under the same operation id', async () => {
    const { save, user } = open(values(), width);
    save.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    await user.click(await log());
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await user.click(await log());
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]).toEqual(save.mock.calls[0]);
  });

  test('a recipe without portions says it has no values and offers no log', async () => {
    open(values({ portions: null, energy: null, energyUnit: null }), width);
    expect(await screen.findByText(tRecipe('food.recipe.perPortion.none'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: tRecipe('food.recipe.perPortion.log') })).toBeNull();
  });

  test('a recipe that is not listed is not found', async () => {
    open(values(), width, [{ id: 'dddddddd-1111-4000-8000-000000000001', name: 'Alta', ingredients: [] }]);
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });

  test('a copied recipe keeps its ingredient text, under its own heading once it has rows', async () => {
    const copy = { id: ID, name: 'Copie', batchWeightGrams: null, ingredients: [], copiedLines: ['Orez: 300 g'] };
    open(values(), width, [copy]);
    expect(await screen.findByText('Orez: 300 g')).toBeTruthy();
    expect(screen.queryByText(tRecipe('food.recipe.copiedLines'))).toBeNull();
    cleanup();
    open(values(), width, [{ ...copy, ingredients: [{ foodId: 'f1', grams: '300' }] }]);
    expect(await screen.findByText(tRecipe('food.recipe.copiedLines'))).toBeTruthy();
    expect(screen.getByText('Orez: 300 g')).toBeTruthy();
  });

  test('kJ values are shown as kJ and logged as kJ', async () => {
    const { save, user } = open(values({ energyUnit: 'kJ', energy: '1046' }), width);
    await user.click(await log());
    expect(screen.getByText(t('food.unit.kJ'))).toBeTruthy();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({ energyUnit: 'kJ', labelEnergyValue: '1046', recipeId: ID });
  });
});
