// UI audit 2027-01-01, food screens: one card of meals with a group each, forms behind a disclosure, the energy unit
// starting on kcal, a shared macro gap said once, a blocked save that does not write its problem twice, an empty plan
// week, a plan builder without recipes, received templates and long recipe lists.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import { tPlan } from '@reps/i18n/food-plan';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tS4 } from '@reps/i18n/screens-s4';
import { tMealTargets } from '@reps/i18n/w6food';
import { tSlot } from '@reps/i18n/w4food';
import type { LibraryRecipe, MealSlot } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  foodLibrary,
  foodMealSlots,
  foodMealTargets,
  foodTemplates,
} from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

const hold = vi.hoisted(() => ({ plans: [] as unknown[], recipes: [] as unknown[] }));
vi.mock('../../../apps/web/src/domains/food/index.ts', async (original) => {
  const answer = (value: () => unknown) => async () => ({ ok: true, value: value() });
  const real = await original<Record<string, unknown>>();
  return {
    ...real,
    foodPlans: {
      ...(real.foodPlans as object),
      listPlans: answer(() => hold.plans),
      listItemEnergy: answer(() => []),
    },
    foodRecipes: {
      ...(real.foodRecipes as object),
      listSummaries: answer(() => []),
      listRecipes: answer(() => hold.recipes),
    },
    foodPersonalFoods: { ...(real.foodPersonalFoods as object), listPersonalFoods: answer(() => []) },
  };
});

const DAY = '2026-12-08';
const S1 = '5107a000-0000-4000-8000-000000000001' as Uuid;
const S2 = '5107a000-0000-4000-8000-000000000002' as Uuid;
const SLOTS: MealSlot[] = [
  { id: S1, label: 'Mic dejun', position: 1, revision: 1 },
  { id: S2, label: 'Prânz', position: 2, revision: 1 },
];

beforeEach(() => {
  hold.plans = [];
  hold.recipes = [];
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok(SLOTS));
});
afterEach(() => vi.restoreAllMocks());

const disclosure = (summary: string) => screen.getByText(summary).closest('details') as HTMLDetailsElement;
const checked = (name: string) => (screen.getByRole('radio', { name }) as HTMLInputElement).checked;

describe.each(WIDTHS)('food day at %i px', (width) => {
  const open = (food: ReturnType<typeof fakeFood>) =>
    renderApp({ route: `/mancare/${DAY}`, width, account: CLIENT, data: { food } });

  test('entries sit in their meal; those without one come last under "Fără masă"', async () => {
    const food = fakeFood();
    food.seed({ journalDate: DAY, energyValue: '100', foodName: 'Iaurt', mealSlotId: S2 });
    food.seed({ journalDate: DAY, energyValue: '100', foodName: 'Baton' });
    open(food);
    const lunch = await screen.findByRole('region', { name: 'Prânz' });
    expect(within(lunch).getByRole('link', { name: /Iaurt/ })).toBeTruthy();
    const none = screen.getByRole('region', { name: tSlot('food.meals.slotNone') });
    expect(within(none).getByRole('link', { name: /Baton/ })).toBeTruthy();
    expect(within(lunch).queryByRole('link', { name: /Baton/ })).toBeNull();
    expect(lunch.compareDocumentPosition(none) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The meal is named once, by its group, not again in the row.
    expect(within(lunch).getByRole('link', { name: /Iaurt/ }).textContent).not.toContain('Prânz');
  });

  test('the same gap on several macros is said once under the lines', async () => {
    const food = fakeFood();
    food.seed({
      journalDate: DAY,
      energyValue: '90',
      proteinPerBasis: '4' as Decimal,
      fatPerBasis: '2' as Decimal,
      carbohydratePerBasis: '1' as Decimal,
    });
    food.seed({ journalDate: DAY, energyValue: '60' });
    open(food);
    const list = await screen.findByRole('list', { name: t('food.day.macros.section') });
    const note = t('food.day.macros.incomplete', { without: t('food.nutrient.withoutOne') });
    expect(screen.getAllByText(note)).toHaveLength(1);
    expect(list.textContent).not.toContain(note);
  });

  test('the meal target form waits closed behind "Schimbă ținta unei mese"', async () => {
    vi.spyOn(foodMealTargets, 'getMealTargets').mockImplementation(async () => ok([]));
    renderApp({ route: '/mancare/obiective', width, account: CLIENT, data: { food: fakeFood() } });
    await screen.findByText(tMealTargets('food.mealTargets.open'));
    expect(disclosure(tMealTargets('food.mealTargets.open')).open).toBe(false);
  });
});

describe.each(WIDTHS)('forms behind a disclosure at %i px', (width) => {
  test('the goal and target forms are closed until asked for, with the unit on kcal', async () => {
    const { user } = renderApp({ route: '/mancare/obiective', width, account: CLIENT, data: { food: fakeFood() } });
    await screen.findByText(t('food.goals.open'));
    expect(disclosure(t('food.goals.open')).open).toBe(false);
    expect((await screen.findByText(t('food.targets.open'))).closest('details')?.open).toBe(false);
    await user.click(screen.getByText(t('food.goals.open')));
    expect(disclosure(t('food.goals.open')).open).toBe(true);
    const unit = within(disclosure(t('food.goals.open'))).getByRole('radio', { name: t('food.unit.kcal') });
    expect((unit as HTMLInputElement).checked).toBe(true);
  });

  test('the optional nutrients of a label are closed, and the energy unit is kcal', async () => {
    renderApp({ route: '/mancare/adauga?fila=manual', width, account: CLIENT, data: { food: fakeFood() } });
    await screen.findByText(t('food.nutrient.optional'));
    expect(disclosure(t('food.nutrient.optional')).open).toBe(false);
    expect(checked(t('food.unit.kcal'))).toBe(true);
  });

  test('a blocked label save announces its problem once, without a second visible copy', async () => {
    const { user } = renderApp({
      route: '/mancare/adauga?fila=manual',
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await user.click(await screen.findByRole('button', { name: t('food.form.save') }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBeTruthy();
    expect(alert.className).toContain('visually-hidden');
  });

  test('an energy-only save shows no field error before a press, and the problem on its field after it', async () => {
    const { user } = renderApp({ route: '/mancare/energie', width, account: CLIENT, data: { food: fakeFood() } });
    const save = await screen.findByRole('button', { name: t('food.form.save') });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(checked(t('food.unit.kcal'))).toBe(true);
    await user.click(save);
    expect((await screen.findByRole('alert')).className).toContain('visually-hidden');
    expect(screen.getAllByRole('textbox').some((field) => field.getAttribute('aria-invalid') === 'true')).toBe(true);
  });

  test('an untouched personal food form leaves without a question', async () => {
    const { user } = renderApp({
      route: '/mancare/alimente-proprii',
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await screen.findByRole('radio', { name: t('food.unit.kcal') });
    expect(checked(t('food.unit.kcal'))).toBe(true);
    await user.click(screen.getByRole('button', { name: t('action.back') }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe.each(WIDTHS)('plan at %i px', (width) => {
  test('an empty week says so in one line, and Save says why it does nothing', async () => {
    renderApp({ route: '/mancare/plan', width, account: CLIENT });
    expect(await screen.findByText(tPlan('food.plan.weekEmpty'))).toBeTruthy();
    expect(screen.queryByText(tPlan('food.plan.dayEmpty'))).toBeNull();
    const save = screen.getByRole('button', { name: tPlan('food.plan.save') });
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(tPlan('food.plan.nothingToSave'))).toBeTruthy();
  });

  test('each planned day is written with its date', async () => {
    hold.recipes = [{ id: 'r1', name: 'Terci', ingredients: [], batchWeightGrams: '500' }];
    hold.plans = [
      {
        id: 'p1',
        weekStart: '2026-12-07',
        status: 'active',
        revision: 1,
        plannedSlots: null,
        items: [{ id: 'i1', locked: false, weekday: 2, mealSlotId: S1, recipeId: 'r1', foodId: null, portion: '200' }],
      },
    ];
    renderApp({ route: '/mancare/plan', width, account: CLIENT });
    const date = formatCivilDate('2026-12-08' as CivilDate, 'dayMonth');
    expect(await screen.findByText((text) => text.endsWith(`, ${date}`))).toBeTruthy();
  });

  test('without a recipe the builder offers where to get one and draws no form', async () => {
    renderApp({ route: '/mancare/plan/obiectiv', width, account: CLIENT, data: { food: fakeFood() } });
    expect(await screen.findByText(tPlan('food.plan.generate.noRecipes'))).toBeTruthy();
    expect(screen.getByRole('link', { name: tRecipe('food.recipe.new') }).getAttribute('href')).toContain(
      '/mancare/alimente-proprii?reteta=noua',
    );
    expect(screen.getByRole('link', { name: tRecipe('food.library.link') })).toBeTruthy();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});

describe.each(WIDTHS)('lists at %i px', (width) => {
  test('no received template: the screen leads to the own foods', async () => {
    vi.spyOn(foodTemplates, 'listReceivedTemplates').mockImplementation(async () => ok([]));
    renderApp({ route: '/mancare/sabloane', width, account: CLIENT });
    expect((await screen.findByRole('link', { name: tS4('received.toFoods') })).getAttribute('href')).toContain(
      '/mancare/alimente-proprii',
    );
  });

  test('a recipe search shows ten rows, then the rest on "Arată mai multe"', async () => {
    vi.spyOn(foodLibrary, 'search').mockImplementation(async () =>
      ok(
        Array.from({ length: 12 }, (_, i) => ({
          id: `cccccccc-4444-4000-8000-${String(i).padStart(12, '0')}`,
          title: `Zz rețetă ${i + 1}`,
          portions: 2,
          energyPerPortion: '100',
          energyUnit: 'kcal',
          cookMinutes: null,
          costLevel: null,
          steps: [],
          ingredients: [],
        })) as unknown as LibraryRecipe[],
      ),
    );
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: tRecipe('food.library.search') }), 'zz');
    await user.click(screen.getByRole('button', { name: tRecipe('food.library.searchAction') }));
    const rows = () => screen.queryAllByRole('link', { name: /Zz rețetă / });
    await waitFor(() => expect(rows()).toHaveLength(10));
    await user.click(screen.getByRole('button', { name: t('action.showMore') }));
    expect(rows()).toHaveLength(12);
  });

  test('the catalog search field comes before the favourites filter', async () => {
    renderApp({ route: '/mancare/cauta', width, account: CLIENT, data: { food: fakeFood() } });
    const field = await screen.findByRole('textbox', { name: t('food.catalog.search.label') });
    const filter = await screen.findByRole('checkbox', { name: tFoodMarks('food.favourite.only') });
    await waitFor(() => expect(field.compareDocumentPosition(filter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy());
  });
});
