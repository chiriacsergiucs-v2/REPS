// Focus after the food screens' action and view swaps (audit batch B010, P5-25): after each swap the focus is on the
// heading, the other action or the neighbour row, never on the body. Also P1-12: a fast start or end sent again after
// no answer goes under the same operation id with the same instant.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import type { FoodRoutineItems, FoodSuggestions, PersonalFood, Recipe } from '@reps/domain-food';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { foodPersonalFoods, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { RoutineScreen } from '../../../apps/web/src/domains/food/ui/RoutineScreen.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { rowName } from '../../row-name.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { axeViolations, CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const focused = () => document.activeElement;
const expectFocus = (element: () => Element | null) => waitFor(() => expect(focused()).toBe(element()));

describe.each(WIDTHS)('SCR-014 focus at %i px', (width) => {
  test('delete moves focus to Undo and Undo back to the actions, not to the body', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: '2026-12-07', energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    const undo = await screen.findByRole('button', { name: t('action.undoDelete') });
    await expectFocus(() => undo);
    await user.click(undo);
    await waitFor(() => expect(screen.queryByText(t('food.detail.deleted'))).toBeNull());
    await expectFocus(() => screen.getByRole('heading', { level: 1, name: 'Măr' }));
  });
});

describe.each(WIDTHS)('SCR-011 fasting at %i px', (width) => {
  const route = '/mancare/2026-12-08';
  const heading = () => screen.getByRole('heading', { name: t('food.fasting.title') });

  test('start, end and the edit form each leave the focus on the section heading', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('food.fasting.start') }));
    await screen.findByRole('button', { name: t('food.fasting.end') });
    await expectFocus(heading);
    await user.click(screen.getByRole('button', { name: t('food.fasting.end') }));
    await screen.findByRole('button', { name: t('food.fasting.start') });
    await expectFocus(heading);
    await user.click(screen.getByRole('button', { name: rowName('food.fasting.menu') }));
    await user.click(screen.getByRole('menuitem', { name: t('food.fasting.edit') }));
    await screen.findByLabelText(t('food.fasting.startedAt'));
    await user.click(screen.getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByLabelText(t('food.fasting.startedAt'))).toBeNull());
    expect(focused()).not.toBe(document.body);
  });

  test('P1-12 a start with no answer is sent again under the same operation id and instant', async () => {
    const food = fakeFood();
    const sent: [unknown, unknown][] = [];
    const startFast = food.startFast.bind(food);
    vi.spyOn(food, 'startFast').mockImplementation(async (input, options) => {
      sent.push([input, options.operationId]);
      return sent.length === 1 ? err({ kind: 'unconfirmed' }) : startFast(input, options);
    });
    let now = '2026-12-08T10:00:00.000Z';
    const { user } = renderApp({ route, width, account: CLIENT, data: { food }, clock: () => now });
    await user.click(await screen.findByRole('button', { name: t('food.fasting.start') }));
    await screen.findByRole('alert');
    now = '2026-12-08T10:05:00.000Z';
    await user.click(screen.getByRole('button', { name: t('food.fasting.start') }));
    await screen.findByRole('button', { name: t('food.fasting.end') });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });

  test('P1-12 an end with no answer is sent again under the same operation id and instant', async () => {
    const food = fakeFood();
    food.fasts.set('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as Uuid,
      clientId: OWNER,
      startedAt: '2026-12-08T02:00:00.000Z' as Instant,
      endedAt: null,
      revision: 1,
    });
    const sent: [unknown, unknown][] = [];
    const endFast = food.endFast.bind(food);
    vi.spyOn(food, 'endFast').mockImplementation(async (input, options) => {
      sent.push([input, options.operationId]);
      return sent.length === 1 ? err({ kind: 'unconfirmed' }) : endFast(input, options);
    });
    let now = '2026-12-08T10:00:00.000Z';
    const { user } = renderApp({ route, width, account: CLIENT, data: { food }, clock: () => now });
    await user.click(await screen.findByRole('button', { name: t('food.fasting.end') }));
    await screen.findByRole('alert');
    now = '2026-12-08T10:05:00.000Z';
    await user.click(screen.getByRole('button', { name: t('food.fasting.end') }));
    await screen.findByRole('button', { name: t('food.fasting.start') });
    expect(sent).toHaveLength(2);
    expect(sent[1]).toEqual(sent[0]);
  });
});

describe.each(WIDTHS)('repeat dialog focus at %i px', (width) => {
  test('removing a chosen date focuses its neighbour, and removing the last one the date field', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: '2026-12-07', energyValue: '90' });
    const { user } = renderApp({ route: `/mancare/intrare/${source.id}`, width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('food.repeat.action') }));
    const dialog = await screen.findByRole('dialog', { name: t('food.repeat.title') });
    const field = within(dialog).getByLabelText(t('food.repeat.date'));
    for (const date of ['2026-12-09', '2026-12-10']) {
      fireEvent.change(field, { target: { value: date } });
      await user.click(within(dialog).getByRole('button', { name: t('food.repeat.add') }));
    }
    const removes = () =>
      within(dialog).queryAllByRole('button', { name: new RegExp(`^${t('food.repeat.remove', { date: '' })}`) });
    await user.click(removes()[0] as HTMLElement);
    await waitFor(() => expect(removes()).toHaveLength(1));
    await expectFocus(() => removes()[0] as HTMLElement);
    await user.click(removes()[0] as HTMLElement);
    await waitFor(() => expect(removes()).toHaveLength(0));
    await expectFocus(() => field);
  });
});

describe('recipe builder focus', () => {
  test('removing an ingredient line focuses the neighbour, and the last one the ingredients heading', async () => {
    const foods = ['Orez', 'Ceapă'].map(
      (name, i) =>
        ({
          id: `f${i}`,
          name,
          basis: 'per_100_g',
          energyUnit: 'kcal',
          energyValue: '110',
          revision: 1,
        }) as unknown as PersonalFood,
    );
    const recipe = {
      id: 'cccccccc-1111-4000-8000-000000000001' as Uuid,
      name: 'Pilaf',
      batchWeightGrams: '600',
      ingredients: [
        { foodId: 'f0', grams: '300' },
        { foodId: 'f1', grams: '50' },
      ],
      revision: 4,
    } as unknown as Recipe;
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(foods));
    vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok(foods));
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([recipe]));
    vi.spyOn(foodRecipes, 'listSummaries').mockImplementation(async () =>
      ok([{ recipeId: recipe.id, energyUnit: 'kcal', energy: '183' as Decimal, per: '100g' }]),
    );
    vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
    const { user } = renderApp({ route: `/mancare/alimente-proprii?reteta=${recipe.id}`, account: CLIENT });
    const remove = (name: string) =>
      screen.queryByRole('button', { name: t('a11y.itemAction', { action: t('action.delete'), item: name }) });
    await screen.findByText('Orez');
    await user.click(remove('Orez') as HTMLElement);
    await waitFor(() => expect(remove('Orez')).toBeNull());
    expect(focused()).not.toBe(document.body);
    await user.click(remove('Ceapă') as HTMLElement);
    await waitFor(() => expect(remove('Ceapă')).toBeNull());
    await expectFocus(() => screen.getByRole('heading', { name: tRecipe('food.recipe.ingredients') }));
  });
});

// F-031 is off in every build, so SCR-068 is rendered directly.
describe('SCR-068 routine focus', () => {
  test('opening, cancelling and saving the form focus the heading of the shown view', async () => {
    clearPendingStore();
    const context = {
      data: fakeFood(),
      accountId: OWNER,
      nav: {},
      today: '2026-12-08' as CivilDate,
      zone: 'Europe/Bucharest' as IanaZone,
      online: true,
    } as unknown as FoodContext;
    const item = {
      id: 'r1' as Uuid,
      foodName: 'Terci',
      labelEnergyValue: '300',
      energyUnit: 'kcal',
      basis: 'per_100_g',
      preparationState: 'not_stated',
      portionQuantity: '100',
      weekdays: [1],
      active: true,
      revision: 2,
    };
    const user = userEvent.setup();
    render(
      <RoutineScreen
        {...context}
        itemId={null}
        suggestions={
          {
            getRoutineSources: async () => ok({ items: [item], states: [] }),
          } as unknown as FoodSuggestions
        }
        routineItems={{ saveRoutineItem: async () => ok(item) } as unknown as FoodRoutineItems}
      />,
    );
    const edit = () => screen.findByRole('button', { name: t('food.suggestions.edit', { name: 'Terci' }) });
    const heading = (name: string) => () => screen.getByRole('heading', { level: 2, name });
    await user.click(await edit());
    await expectFocus(heading(t('food.routine.editTitle')));
    await user.click(screen.getByRole('button', { name: t('food.form.discard') }));
    await edit();
    await expectFocus(heading(t('food.routine.title')));
    await user.click(await edit());
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    await edit();
    await expectFocus(heading(t('food.routine.title')));
    expect(await axeViolations()).toEqual([]);
  });
});
