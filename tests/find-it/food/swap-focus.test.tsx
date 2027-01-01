// Audit P5-25, the food view swaps: deleting and undoing an entry (SCR-014), removing a chosen repeat date and removing
// a recipe ingredient (SCR-072) put focus on the new control, the neighbour row or the heading, never on the page.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodPersonalFoods, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/food.ts';

afterEach(async () => {
  await resetStrength();
  vi.restoreAllMocks();
});

const entry = () => {
  const food = fakeFood();
  const source = food.seed({ journalDate: '2026-12-07', energyValue: '90', foodName: 'Iaurt' });
  return renderApp({ route: `/mancare/intrare/${source.id}`, account: CLIENT, data: { food } });
};

describe('food swaps', () => {
  test('a deleted entry focuses "undo"; the undo focuses the heading', async () => {
    const { user } = entry();
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    const confirm = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(confirm).getByRole('button', { name: t('action.delete') }));
    const undo = await screen.findByRole('button', { name: t('action.undoDelete') });
    await waitFor(() => expect(document.activeElement).toBe(undo));
    await user.click(undo);
    await screen.findByRole('button', { name: t('action.delete') });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  test('a removed repeat date focuses the neighbour, the last one the date field', async () => {
    const { user } = entry();
    await user.click(await screen.findByRole('button', { name: t('food.repeat.action') }));
    const dialog = await screen.findByRole('dialog', { name: t('food.repeat.title') });
    const field = within(dialog).getByLabelText(t('food.repeat.date'));
    for (const iso of ['2026-12-09', '2026-12-10']) {
      await user.clear(field);
      await user.type(field, iso);
      await user.click(within(dialog).getByRole('button', { name: t('food.repeat.add') }));
    }
    const removes = () =>
      within(dialog)
        .getAllByRole('listitem')
        .map((item) => within(item).getByRole('button'));
    await user.click(removes()[0] as HTMLElement);
    await waitFor(() => expect(document.activeElement).toBe(removes()[0]));
    await user.click(removes()[0] as HTMLElement);
    await waitFor(() => expect(document.activeElement).toBe(field));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  test('a removed ingredient focuses the neighbour, the last one the ingredients heading', async () => {
    const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
    const own = (id: string, name: string) =>
      ({
        id,
        name,
        basis: 'per_100_g',
        energyUnit: 'kcal',
        energyValue: '110',
        revision: 1,
      }) as unknown as PersonalFood;
    const foods = [own('f1', 'Orez'), own('f2', 'Ceapă')];
    const recipe = {
      id: ID,
      name: 'Pilaf',
      batchWeightGrams: '600',
      ingredients: [
        { foodId: 'f1', grams: '300' },
        { foodId: 'f2', grams: '100' },
      ],
      revision: 4,
    } as unknown as Recipe;
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(foods));
    vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok(foods));
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([recipe]));
    vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
    const { user } = renderApp({ route: `/mancare/alimente-proprii?reteta=${ID}`, account: CLIENT });
    const remove = (name: string) => t('a11y.itemAction', { action: t('action.delete'), item: name });

    await user.click(await screen.findByRole('button', { name: remove('Orez') }));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: remove('Ceapă') })));
    await user.click(screen.getByRole('button', { name: remove('Ceapă') }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('heading', { level: 2, name: tRecipe('food.recipe.ingredients') }),
      ),
    );
  });
});
