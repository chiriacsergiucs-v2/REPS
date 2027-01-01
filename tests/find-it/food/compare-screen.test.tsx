// Task 261 (F-101, SCR-074): two foods side by side from the catalog and the owner's own foods, an unknown value said
// as unknown, the focus on the filled slot, and the feature-off builds (T-201).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { CatalogProduct, PersonalFood } from '@reps/domain-food';
import { ok } from '@reps/shared/result';
import { catalogReads, foodFavourites, foodPersonalFoods } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ROUTE = '/mancare/compara';
const PRODUCT = {
  id: 'p1',
  source: 'curated',
  name: 'Iaurt',
  energyKcalPer100g: '60',
  proteinPer100g: '3.5',
  fatPer100g: null,
  carbohydratePer100g: null,
  category: null,
} as unknown as CatalogProduct;
const OWN = [
  { id: 'f1', name: 'Ovăz', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '380' },
  { id: 'f2', name: 'Lapte', basis: 'per_100_ml', energyUnit: 'kcal', energyValue: '64' },
] as unknown as PersonalFood[];

function stub() {
  vi.spyOn(catalogReads, 'searchCatalog').mockImplementation(async () => ok([PRODUCT]));
  vi.spyOn(foodFavourites, 'listFavourites').mockImplementation(async () => ok([]));
  return vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(OWN));
}

const cells = (label: string) => {
  const row = within(screen.getByRole('table')).getByRole('rowheader', { name: label }).closest('tr') as HTMLElement;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent);
};

describe.each(WIDTHS)('SCR-074 compare at %i px', (width) => {
  const open = () => renderApp({ route: ROUTE, width, account: CLIENT });
  const press = async (user: ReturnType<typeof open>['user'], name: string) =>
    user.click(await screen.findByRole('button', { name }));
  // The picker's own history step is taken back after a choice.
  const pickerClosed = () => waitFor(() => expect(window.history.state?.repsPick).toBeFalsy());

  test('a catalog product and an own food are compared per 100 g', async () => {
    stub();
    const { user } = open();
    await press(user, tFoodMarks('food.compare.chooseFirst'));
    await user.type(screen.getByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    await press(user, 'Iaurt');
    await pickerClosed();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: tFoodMarks('food.compare.changeFirst') })),
    );
    expect(cells(tFoodMarks('food.compare.protein'))).toEqual([
      tFoodMarks('food.compare.grams', { amount: '3,5' }),
      tFoodMarks('food.compare.notChosen'),
    ]);
    await press(user, tFoodMarks('food.compare.chooseSecond'));
    // Only values per 100 g are offered: nothing is converted.
    expect(await screen.findByRole('button', { name: 'Ovăz' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Lapte' })).toBeNull();
    await press(user, 'Ovăz');
    await pickerClosed();
    expect(cells(tFoodMarks('food.compare.energy'))).toEqual([
      tFoodMarks('food.compare.kcal', { amount: '60' }),
      tFoodMarks('food.compare.kcal', { amount: '380' }),
    ]);
    expect(cells(tFoodMarks('food.compare.fat'))).toEqual([t('nutrient.unknown'), t('nutrient.unknown')]);
    // A catalog value carries its source's credit beside the table.
    expect(screen.getByText(t('food.catalog.attribution'))).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-201 with F-099 off no own foods are offered or read', async () => {
    vi.stubGlobal('__FEATURE_F_099__', false);
    const own = stub();
    const { user } = open();
    await press(user, tFoodMarks('food.compare.chooseFirst'));
    expect(screen.getByRole('search')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: tFoodMarks('food.compare.own') })).toBeNull();
    expect(own).not.toHaveBeenCalled();
  });

  test('T-201 with F-101 off the route is not found and the search does not link to it', async () => {
    vi.stubGlobal('__FEATURE_F_101__', false);
    stub();
    const first = open();
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    first.unmount();
    renderApp({ route: '/mancare/cauta', width, account: CLIENT });
    expect(await screen.findByRole('heading', { level: 1, name: t('food.catalog.search.title') })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tFoodMarks('food.compare.title') })).toBeNull();
  });
});
