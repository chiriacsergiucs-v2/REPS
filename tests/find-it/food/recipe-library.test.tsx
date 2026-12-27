// Tasks 283 and 325 (F-128, F-116): the recipe library (SCR-101): search, filters, open and copy. The library adapter is
// the app's own object with its calls replaced.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { LibraryRecipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { foodLibrary } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

afterEach(() => vi.restoreAllMocks());

const ID = 'cccccccc-2222-4000-8000-000000000001' as Uuid;
const RECIPE = {
  id: ID,
  title: 'Supă de linte',
  portions: 4,
  energyPerPortion: '300',
  energyUnit: 'kcal',
  cookMinutes: null,
  costLevel: null,
  steps: ['Spală lintea.'],
  ingredients: [{ foodName: 'Linte', quantity: '200', measure: 'g' }],
} as unknown as LibraryRecipe;

function server() {
  const search = vi.spyOn(foodLibrary, 'search').mockImplementation(async () => ok([RECIPE]));
  vi.spyOn(foodLibrary, 'getRecipe').mockImplementation(async () => ok(RECIPE));
  const copy = vi.spyOn(foodLibrary, 'copyRecipe').mockImplementation(async () => ok({ id: ID }));
  return { search, copy };
}

describe.each(WIDTHS)('SCR-101 recipe library at %i px', (width) => {
  test('a search lists the matches with their count, and a time filter is sent and cleared', async () => {
    const { search } = server();
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: tRecipe('food.library.search') }), 'linte');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    expect(await screen.findByRole('link', { name: RECIPE.title })).toBeTruthy();
    expect(screen.getByText(tRecipe('food.filter.count', { n: '1' }))).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: tRecipe('food.filter.under15') }));
    await waitFor(() => expect(search).toHaveBeenLastCalledWith({ query: 'linte', maxCookMinutes: 15 }));
    await user.click(screen.getByRole('radio', { name: tRecipe('food.filter.anyTime') }));
    await waitFor(() => expect(search).toHaveBeenLastCalledWith({ query: 'linte' }));
  });

  test('a search with no letter or digit is refused on the field and sends nothing', async () => {
    const { search } = server();
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    const input = await screen.findByRole('textbox', { name: tRecipe('food.library.search') });
    expect(input.getAttribute('maxlength')).toBe('200');
    await user.type(input, '!!!');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    expect(await screen.findByText(tRecipe('food.library.queryRequired'))).toBeTruthy();
    expect(search).not.toHaveBeenCalled();
  });

  test('an opened recipe shows the attribution and is copied once', async () => {
    const { copy } = server();
    const { user } = renderApp({ route: `/mancare/retete?reteta=${ID}`, width, account: CLIENT });
    const button = await screen.findByRole('button', { name: tRecipe('food.library.copy') });
    expect(screen.getByText(tRecipe('food.library.attribution'))).toBeTruthy();
    await user.click(button);
    await waitFor(() => expect(copy).toHaveBeenCalledTimes(1));
    expect(copy.mock.calls[0]?.[0]).toMatchObject({ libraryRecipeId: ID });
  });
});
