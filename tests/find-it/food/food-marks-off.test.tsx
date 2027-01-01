// T-201 in jsdom for F-008 favourite foods and F-104 Food ratings (Tasks 259, 268): a logged catalog food has neither
// star nor rating, the search has no star and no filter, and nothing is read. The entry screen's slots are chosen when
// the food chunk loads, so the constants are set before this file's imports run.
import { screen } from '@testing-library/react';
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

vi.hoisted(() => {
  Object.assign(globalThis, { __FEATURE_F_008__: false, __FEATURE_F_104__: false });
});

afterEach(() => vi.restoreAllMocks());

const PRODUCT_ID = 'dddddddd-1111-4000-8000-000000000001' as Uuid;

describe.each(WIDTHS)('food marks off at %i px', (width) => {
  test('a logged catalog food has no star and no rating', async () => {
    const favourites = vi.spyOn(foodFavourites, 'listFavourites');
    const rating = vi.spyOn(foodRatings, 'getRating');
    vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok([]));
    const food = fakeFood();
    const entry = food.seed({
      journalDate: '2026-12-08',
      energyValue: '90',
      foodName: 'Iaurt',
      catalogProductId: PRODUCT_ID,
    });
    renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    expect(await screen.findByRole('link', { name: t('action.edit') })).toBeTruthy();
    expect(screen.queryByRole('button', { name: tFoodMarks('food.favourite.add', { name: 'Iaurt' }) })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: tFoodMarks('food.rating.label') })).toBeNull();
    expect(favourites).not.toHaveBeenCalled();
    expect(rating).not.toHaveBeenCalled();
  });

  test('the search has no star and no filter', async () => {
    const favourites = vi.spyOn(foodFavourites, 'listFavourites');
    vi.spyOn(catalogReads, 'searchCatalog').mockImplementation(async () =>
      ok([{ id: PRODUCT_ID, source: 'curated', name: 'Iaurt', energyKcalPer100g: null } as unknown as CatalogProduct]),
    );
    const { user } = renderApp({ route: '/mancare/cauta', width, account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    expect(await screen.findByRole('button', { name: 'Iaurt' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: tFoodMarks('food.favourite.only') })).toBeNull();
    expect(screen.queryByRole('button', { name: tFoodMarks('food.favourite.add', { name: 'Iaurt' }) })).toBeNull();
    expect(favourites).not.toHaveBeenCalled();
  });
});
