// Tasks 259 and 268 in the app (F-008, F-104): the star of a search result and of a logged catalog food, and the rating
// of a logged food. Failures, the filter and the save order are in tests/ui/food/food-marks-search.test.tsx; the
// feature-off build is in food-marks-off.test.tsx.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { CatalogProduct } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { catalogReads, foodFavourites, foodMealSlots, foodRatings } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => vi.restoreAllMocks());

const PRODUCT_ID = 'dddddddd-1111-4000-8000-000000000001' as Uuid;
const PRODUCT = {
  id: PRODUCT_ID,
  source: 'curated',
  sourceCode: '1',
  name: 'Iaurt sintetic',
  gtin: null,
  energyKcalPer100g: '60',
  proteinPer100g: null,
  fatPer100g: null,
  carbohydratePer100g: null,
  fetchedAt: '2026-12-01T00:00:00.000Z',
} as unknown as CatalogProduct;

const add = () => tFoodMarks('food.favourite.add', { name: 'Iaurt sintetic' });
const remove = () => tFoodMarks('food.favourite.remove', { name: 'Iaurt sintetic' });

function stub() {
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () =>
    ok([{ id: '5107a000-0000-4000-8000-000000000001' as Uuid, label: 'Prânz', position: 1, revision: 1 }]),
  );
  vi.spyOn(foodFavourites, 'listFavourites').mockImplementation(async () => ok([]));
  vi.spyOn(foodRatings, 'getRating').mockImplementation(async () => ok(null));
  return {
    setFavourite: vi.spyOn(foodFavourites, 'setFavourite').mockImplementation(async (input) => ok({ on: input.on })),
    setRating: vi.spyOn(foodRatings, 'setRating').mockImplementation(async (input) => ok({ rating: input.rating })),
  };
}

describe.each(WIDTHS)('food marks at %i px', (width) => {
  const entryRoute = () => {
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '90',
      foodName: 'Iaurt sintetic',
      catalogProductId: PRODUCT_ID,
    });
    return renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
  };

  test('a search result is starred and then unstarred', async () => {
    const { setFavourite } = stub();
    vi.spyOn(catalogReads, 'searchCatalog').mockImplementation(async () => ok([PRODUCT]));
    const { user } = renderApp({ route: '/mancare/cauta', width, account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    await user.click(await screen.findByRole('button', { name: add() }));
    await user.click(await screen.findByRole('button', { name: remove() }));
    expect(await screen.findByRole('button', { name: add() })).toBeTruthy();
    expect(setFavourite.mock.calls.map((c) => c[0])).toEqual([
      { reference: { catalogProductId: PRODUCT_ID }, on: true },
      { reference: { catalogProductId: PRODUCT_ID }, on: false },
    ]);
  });

  test('a logged catalog food is starred on its entry', async () => {
    const { setFavourite } = stub();
    const { user } = entryRoute();
    await user.click(await screen.findByRole('button', { name: add() }));
    expect(await screen.findByRole('button', { name: remove() })).toBeTruthy();
    expect(setFavourite.mock.calls[0]?.[0]).toEqual({ reference: { catalogProductId: PRODUCT_ID }, on: true });
  });

  test('a logged catalog food is rated on its entry and the save is said', async () => {
    const { setRating } = stub();
    const { user } = entryRoute();
    await user.click(await screen.findByRole('radio', { name: tFoodMarks('food.rating.value', { value: '4' }) }));
    expect(await screen.findByText(tFoodMarks('food.rating.saved'))).toBeTruthy();
    await waitFor(() => expect(setRating).toHaveBeenCalledTimes(1));
    expect(setRating.mock.calls[0]?.[0]).toEqual({ reference: { catalogProductId: PRODUCT_ID }, rating: 4 });
  });
});
