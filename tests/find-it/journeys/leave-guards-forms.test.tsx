// Audit P5-23, the other forms: personal food, meal target, saved meal, new recipe, recipe link, energy-only entry and
// activity. Leaving with
// typed input asks first and a reload is asked about; keeping stays with the input, discarding leaves. A clean form does
// neither.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tRunA } from '@reps/i18n/run-a';
import { tMealTargets } from '@reps/i18n/w6food';
import type { ActivityServer } from '@reps/domain-strength/data';
import { tActivity } from '@reps/i18n/activity';
import type { Recipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import {
  foodMealSlots,
  foodMealTargets,
  foodPersonalFoods,
  foodRecipes,
} from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, expectAccessible, renderApp } from '../setup.tsx';

afterEach(async () => {
  try {
    await expectAccessible();
  } finally {
    cleanup();
    vi.restoreAllMocks();
    // A closing dialog's history step lands before the next test sets its route.
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
});

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const RECIPE = { id: ID, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], revision: 1 } as unknown as Recipe;

const SLOT = { id: 'dddddddd-1111-4000-8000-000000000001' as Uuid, label: 'Mic dejun', position: 1, revision: 1 };

const APP = { title: 'dialog.discard.title', keep: 'dialog.discard.keep', drop: 'dialog.discard.confirm' } as const;
const FOOD = { title: 'food.form.discard.title', keep: 'food.form.keepEditing', drop: 'food.form.discard' } as const;

const FORMS = [
  { form: 'personal food', route: '/mancare/alimente-proprii', field: () => t('food.personal.name'), ask: APP },
  {
    form: 'meal target',
    route: '/mancare/obiective',
    field: () => tMealTargets('food.mealTargets.energy'),
    ask: APP,
    typed: '500',
  },
  { form: 'saved meal', route: '/mancare/mese', field: () => t('food.savedMeal.name'), ask: APP },
  {
    form: 'new recipe',
    route: '/mancare/alimente-proprii?reteta=noua',
    // The field's name carries its hint, so it is matched from the start.
    field: () => new RegExp(`^${tRecipe('food.recipe.builder.name')}`),
    ask: FOOD,
  },
  { form: 'recipe link', route: `/mancare/reteta/${ID}/link`, field: () => tRunA('food.recipe.sourceUrl'), ask: FOOD },
  { form: 'energy only', route: '/mancare/energie', field: () => t('food.energy.value'), ask: FOOD, typed: '500' },
];

const open = (route: string) => {
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([RECIPE]));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
  vi.spyOn(foodRecipes, 'listSummaries').mockImplementation(async () => ok([]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([]));
  // The meal target section shows only with the client's meal slots.
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok([SLOT]));
  vi.spyOn(foodMealTargets, 'getMealTargets').mockImplementation(async () => ok([]));
  return renderApp({ route, account: CLIENT });
};
const input = (name: string | RegExp) => screen.findByRole<HTMLInputElement>('textbox', { name });
const leave = () => screen.getByRole('link', { name: t('nav.account') });
const atAccount = () => screen.findByRole('heading', { level: 1, name: t('account.title') });
const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

describe('the activity form', () => {
  test('dirty: leaving asks and a reload is asked about; discarding leaves', async () => {
    const activity = { listActivities: async () => ok([]) } as unknown as ActivityServer;
    const { user } = renderApp({ route: '/antrenamente/activitate', account: CLIENT, data: { activity } });
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    expect(reloadAsked()).toBe(false);
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Alergare');
    expect(reloadAsked()).toBe(true);
    await user.click(leave());
    const first = await screen.findByRole('alertdialog', { name: t(APP.title) });
    await user.click(within(first).getByRole('button', { name: t(APP.keep) }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(screen.getByLabelText<HTMLInputElement>(tActivity('activity.field.kind')).value).toBe('Alergare');
    await user.click(leave());
    const second = await screen.findByRole('alertdialog', { name: t(APP.title) });
    await user.click(within(second).getByRole('button', { name: t(APP.drop) }));
    expect(await atAccount()).toBeTruthy();
  });
});

describe.each(FORMS)('the $form form', ({ route, field, ask, typed = 'Terci' }) => {
  test('dirty: leaving asks; keeping stays with the input, discarding leaves', async () => {
    const { user } = open(route);
    await user.type(await input(field()), typed);
    expect(reloadAsked()).toBe(true);
    await user.click(leave());
    const first = await screen.findByRole('alertdialog', { name: t(ask.title) });
    await user.click(within(first).getByRole('button', { name: t(ask.keep) }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect((await input(field())).value).toBe(typed);
    await user.click(leave());
    const second = await screen.findByRole('alertdialog', { name: t(ask.title) });
    await user.click(within(second).getByRole('button', { name: t(ask.drop) }));
    expect(await atAccount()).toBeTruthy();
  });

  test('clean: leaving does not ask', async () => {
    const { user } = open(route);
    await input(field());
    expect(reloadAsked()).toBe(false);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
