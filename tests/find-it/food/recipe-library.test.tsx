// Tasks 283 and 325 (F-128, F-116): the recipe library (SCR-101): search, filters, open and copy. The library adapter is
// the app's own object with its calls replaced.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { LibraryRecipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodLibrary } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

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
    expect(await screen.findByRole('link', { name: new RegExp(RECIPE.title) })).toBeTruthy();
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

  // Audit fc4 B4 (UI-1, UI-6, COR-8).
  test('a failed second search shows none of the first answer', async () => {
    const { search } = server();
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    const box = await screen.findByRole('textbox', { name: tRecipe('food.library.search') });
    await user.type(box, 'linte');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    await screen.findByRole('link', { name: new RegExp(RECIPE.title) });
    search.mockImplementation(async () => err({ kind: 'unconfirmed' }));
    await user.clear(box);
    await user.type(box, 'orez');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByRole('link', { name: new RegExp(RECIPE.title) })).toBeNull();
    expect(screen.queryByText(tRecipe('food.filter.count', { n: '1' }))).toBeNull();
  });

  test('a full answer says it shows the first 50 only', async () => {
    const { search } = server();
    search.mockImplementation(async () =>
      ok(Array.from({ length: 50 }, (_, i) => ({ ...RECIPE, id: `${ID.slice(0, -2)}${10 + i}` as Uuid }))),
    );
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: tRecipe('food.library.search') }), 'linte');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    expect(await screen.findByText(tRecipe('food.library.capped', { n: '50' }))).toBeTruthy();
  });

  test('an empty search sends nothing and moves focus to the field', async () => {
    const { search } = server();
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    const box = await screen.findByRole('textbox', { name: tRecipe('food.library.search') });
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    await waitFor(() => expect(document.activeElement).toBe(box));
    expect(screen.getByText(tRecipe('food.library.queryRequired'))).toBeTruthy();
    expect(search).not.toHaveBeenCalled();
  });
});
