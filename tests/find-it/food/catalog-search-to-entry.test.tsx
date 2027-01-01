// Task 251 (F-005, SCR-116): a chosen product fills the label form, its macros are dropped on another basis, and the
// route is absent with the feature off; Task 904: the meal and date of the meal row's search link reach the saved entry.
// The search states and the attribution are in tests/ui/food/food-marks-search.test.tsx.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { CatalogProduct, MealSlot } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import { catalogReads, foodFavourites, foodMealSlots } from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const SLOT = '5107a000-0000-4000-8000-000000000002' as Uuid;
const SLOTS: MealSlot[] = [{ id: SLOT, label: 'Prânz', position: 1, revision: 1 }];
const PRODUCT = {
  id: 'dddddddd-1111-4000-8000-000000000001',
  source: 'open_food_facts',
  sourceCode: '1',
  name: 'Iaurt sintetic',
  gtin: null,
  energyKcalPer100g: '60.5',
  proteinPer100g: '4',
  fatPer100g: null,
  carbohydratePer100g: null,
  fetchedAt: '2026-12-01T00:00:00.000Z',
} as unknown as CatalogProduct;

function stub() {
  vi.spyOn(catalogReads, 'searchCatalog').mockImplementation(async () => ok([PRODUCT]));
  vi.spyOn(foodFavourites, 'listFavourites').mockImplementation(async () => ok([]));
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(SLOTS));
}

describe.each(WIDTHS)('SCR-116 to the label form at %i px', (width) => {
  const open = (route: string, food: FakeFood) => renderApp({ route, width, account: CLIENT, data: { food } });
  type User = ReturnType<typeof open>['user'];

  const pick = async (user: User) => {
    await user.type(await screen.findByRole('textbox', { name: t('food.catalog.search.label') }), 'iaurt{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Iaurt sintetic' }));
    await screen.findByRole('textbox', { name: t('food.form.value') });
  };
  const valueOf = (name: string) => (screen.getByRole('textbox', { name }) as HTMLInputElement).value;
  const isChecked = (name: string) => (screen.getByRole('radio', { name }) as HTMLInputElement).checked;
  const fillAndSave = async (user: User, save = t('food.form.save')) => {
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '150');
    await user.click(screen.getByRole('button', { name: save }));
  };
  const saved = async (food: FakeFood) => {
    await waitFor(() => expect(food.entries.size).toBe(1));
    return food.calls.find((c) => c.name === 'saveFoodEntry')?.payload as Record<string, unknown>;
  };

  test('the choice fills the form, says to check it, and nothing is saved before Save', async () => {
    stub();
    const food = fakeFood();
    const { user } = open('/mancare/cauta?data=2026-12-05', food);
    await pick(user);
    expect(valueOf(t('food.form.name'))).toBe('Iaurt sintetic');
    expect(valueOf(t('food.form.value'))).toBe('60,5');
    expect(valueOf(t('food.form.portion'))).toBe('');
    expect(isChecked(t('food.unit.kcal'))).toBe(true);
    expect(isChecked(t('food.basis.per100g'))).toBe(true);
    expect(screen.getByText(new RegExp(t('food.catalog.check')))).toBeTruthy();
    expect(food.entries.size).toBe(0);
    await fillAndSave(user);
    expect(await saved(food)).toMatchObject({
      route: 'catalog',
      catalogProductId: PRODUCT.id,
      proteinPerBasis: '4',
      journalDate: '2026-12-05',
    });
  });

  test('on another basis the hidden macros are not saved', async () => {
    stub();
    const food = fakeFood();
    const { user } = open('/mancare/cauta', food);
    await pick(user);
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100ml') }));
    await fillAndSave(user);
    const sent = await saved(food);
    expect(sent.basis).toBe('per_100_ml');
    expect(sent.proteinPerBasis ?? null).toBeNull();
  });

  test('Task 904 the meal and date of the meal row search link reach the saved entry', async () => {
    stub();
    const food = fakeFood();
    const { user } = open('/mancare/2026-12-05', food);
    await user.click(await screen.findByRole('link', { name: t('food.catalog.search.forMeal', { slot: 'Prânz' }) }));
    const manual = await screen.findByRole('link', { name: t('food.scan.fallback.enterLabel') });
    for (const link of [manual, screen.getByRole('link', { name: t('food.scan.open') })]) {
      expect(link.getAttribute('href')).toContain('data=2026-12-05');
      expect(link.getAttribute('href')).toContain(`masa=${SLOT}`);
    }
    await pick(user);
    expect(((await screen.findByRole('radio', { name: 'Prânz' })) as HTMLInputElement).checked).toBe(true);
    await fillAndSave(user, t('food.form.saveTo', { meal: 'Prânz' }));
    expect(await saved(food)).toMatchObject({ journalDate: '2026-12-05', mealSlotId: SLOT });
  });

  test('T-201 with F-005 off the route is not found', async () => {
    vi.stubGlobal('__FEATURE_F_005__', false);
    stub();
    open('/mancare/cauta', fakeFood());
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(screen.queryByRole('search')).toBeNull();
  });
});
