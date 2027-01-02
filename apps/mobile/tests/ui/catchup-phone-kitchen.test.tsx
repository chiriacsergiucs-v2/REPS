// planning/test-gaps.md catch-up, Tasks 927 to 929 on the phone: the grocery sheets, delete and clear, plan meal
// removal, recipe step reorder and remove, typed ingredient lines, leave guards, tab and day links, logging a recipe by
// amount, and the separate pending ids of the two recipe logs and the held plan form.
import { RID, TODAY, WEEKDAY, mockPorts, opId, open, press, recipe, recipeReads } from './run-mocks.ts';
import { t } from '@reps/i18n';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tLines } from '@reps/i18n/food-lines';
import { tPlan } from '@reps/i18n/food-plan';
import { tPrep } from '@reps/i18n/food-prep';
import { tRecipe } from '@reps/i18n/food-recipe';
import { weekStartOf } from '@reps/domain-food';
import { ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { GroceryScreen } from '../../src/features/food/GroceryScreen.tsx';
import { MoreLinks } from '../../src/features/food/MoreLinks.tsx';
import { PlanBuilderScreen } from '../../src/features/food/PlanBuilderScreen.tsx';
import { PlanScreen } from '../../src/features/food/PlanScreen.tsx';
import { RecipeBuilderScreen } from '../../src/features/food/RecipeBuilderScreen.tsx';
import { RecipeScreen } from '../../src/features/food/RecipeScreen.tsx';
import { RecipeStepsScreen } from '../../src/features/food/RecipeStepsScreen.tsx';
import { RecipeTabs } from '../../src/features/food/RecipeTabs.tsx';
import { SLOTS, deferred, ports, state } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, ok } from './harness.tsx';

const PLAN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ITEM = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const failing = () => jest.fn(async () => err({ kind: 'invalid', field: 'other', code: 'bad' }));
const pressLast = async (name: string) => {
  const found = await screen.findAllByRole('button', { name });
  await fireEvent.press(found[found.length - 1] as (typeof found)[number]);
};
const type = async (label: string, value: string) => fireEvent.changeText(await screen.findByLabelText(label), value);

describe('grocery commands', () => {
  const item = {
    id: '12121212-1212-4212-8212-121212121212',
    label: 'Lapte',
    quantity: '2',
    unit: 'g',
    checked: false,
    recipeId: null,
  };
  const list = (items: unknown[] = [item], revision = 1) => ({ id: 'l', clientId: ACCOUNT_ID, items, revision });
  function reads(value: unknown) {
    recipeReads();
    mockPorts.foodGrocery.readList = jest.fn(async () => ok(value));
    mockPorts.foodPlans.listPlans = jest.fn(async () => ok([]));
  }

  it('adds a typed line once, and a failure is said and keeps the typed values', async () => {
    reads(list());
    const answer = deferred<unknown>();
    mockPorts.foodGrocery.saveList = jest.fn(() => answer.promise);
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.add'));
    await type(t('food.personal.name'), 'Ouă');
    await type(t('food.targets.amount'), '6');
    await fireEvent.press(screen.getByRole('radio', { name: tGrocery('food.grocery.pieces') }));
    await pressLast(tGrocery('food.grocery.add'));
    await pressLast(tGrocery('food.grocery.add'));
    expect(mockPorts.foodGrocery.saveList).toHaveBeenCalledTimes(1);
    await act(async () => answer.resolve(err({ kind: 'invalid', field: 'other', code: 'bad' })));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.getByLabelText(t('food.personal.name'))).toHaveProp('value', 'Ouă');
    expect(screen.getByLabelText(t('food.targets.amount'))).toHaveProp('value', '6');
  });
  it('says a build from the diary found nothing', async () => {
    reads(null);
    mockPorts.foodGrocery.buildList = jest.fn(async () => ok(list([])));
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.fromDiary'));
    await press(t('action.continue'));
    expect(await screen.findByText(t('food.report.empty'))).toBeTruthy();
    expect(screen.queryByText(t('error.generic'))).toBeNull();
  });
  it('builds from the diary once, and a failure is said in the sheet', async () => {
    reads(null);
    const answer = deferred<unknown>();
    mockPorts.foodGrocery.buildList = jest.fn(() => answer.promise);
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.fromDiary'));
    await press(t('action.continue'));
    await press(t('action.continue'));
    expect(mockPorts.foodGrocery.buildList).toHaveBeenCalledTimes(1);
    expect(mockPorts.foodGrocery.buildList?.mock.calls[0]?.[0]).toEqual({ from: TODAY, to: TODAY });
    await act(async () => answer.resolve(err({ kind: 'invalid', field: 'other', code: 'bad' })));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.getByRole('button', { name: t('action.continue') })).toBeTruthy();
  });
  it('builds from chosen recipes once, and a failure keeps the choice', async () => {
    reads(null);
    mockPorts.foodGrocery.buildList = failing();
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.fromRecipe'));
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Terci' }));
    await press(t('action.continue'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodGrocery.buildList).toHaveBeenCalledTimes(1);
    expect(mockPorts.foodGrocery.buildList?.mock.calls[0]?.[0]).toEqual({ recipeIds: [RID] });
    expect(screen.getByRole('checkbox', { name: 'Terci' })).toBeChecked();
  });
  it('deletes a line once after the question and says a failure', async () => {
    reads(list());
    mockPorts.foodGrocery.saveList = failing();
    await open(<GroceryScreen />);
    await press(t('food.entry.menu', { name: 'Lapte' }));
    await press(t('action.delete'));
    expect(mockPorts.foodGrocery.saveList).not.toHaveBeenCalled();
    await press(t('action.delete'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodGrocery.saveList).toHaveBeenCalledTimes(1);
    expect(mockPorts.foodGrocery.saveList?.mock.calls[0]?.[0]).toEqual({ removeIds: [item.id] });
    expect(screen.getByRole('checkbox', { name: /Lapte/ })).toBeTruthy();
  });
  it('clears the list once after the question and says a failure', async () => {
    reads(list());
    mockPorts.foodGrocery.saveList = failing();
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.clear'));
    expect(mockPorts.foodGrocery.saveList).not.toHaveBeenCalled();
    await pressLast(tGrocery('food.grocery.clear'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodGrocery.saveList).toHaveBeenCalledTimes(1);
    expect(mockPorts.foodGrocery.saveList?.mock.calls[0]?.[0]).toEqual({ removeIds: [item.id] });
  });
});

const plan = (items: unknown[]) => ({
  id: PLAN,
  clientId: ACCOUNT_ID,
  weekStart: weekStartOf(TODAY),
  source: 'self',
  status: 'active',
  plannedSlots: null,
  items,
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: null,
  revision: 2,
});
function planReads(plans: unknown[]) {
  recipeReads([recipe()]);
  mockPorts.foodPlans.listPlans = jest.fn(async () => ok(plans));
  mockPorts.foodPlans.listItemEnergy = jest.fn(async () => ok([]));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok(SLOTS));
  ports.foodData.getGoals = jest.fn(async () => ok([]));
}

describe('removing a planned meal', () => {
  it('saves the week without it once, and a failure is said and keeps the meal', async () => {
    planReads([
      plan([
        {
          id: ITEM,
          locked: false,
          weekday: WEEKDAY,
          mealSlotId: SLOTS[0]?.id,
          recipeId: RID,
          foodId: null,
          portion: '250',
        },
      ]),
    ]);
    mockPorts.foodPlans.savePlan = failing();
    await open(<PlanScreen />);
    const name = `Terci, ${t(`food.weekday.${WEEKDAY}`)}`;
    await press(t('food.entry.menu', { name }));
    await press(t('action.delete'));
    await press(t('action.delete'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodPlans.savePlan).toHaveBeenCalledTimes(1);
    expect(mockPorts.foodPlans.savePlan?.mock.calls[0]?.[0]).toMatchObject({ items: [] });
    // The meal keeps its row and its menu (the recipe is also named in the "Plan nou" form below).
    expect(screen.getByRole('button', { name: t('food.entry.menu', { name }) })).toBeTruthy();
  });
});

describe('recipe steps reorder and remove', () => {
  const steps = [
    { id: 's1', text: 'Fierbe laptele', minutes: 5 },
    { id: 's2', text: 'Adaugă fulgii', minutes: null },
  ];
  async function editor() {
    recipeReads();
    mockPorts.foodPrep.listSteps = jest.fn(async () => ok(steps));
    mockPorts.foodPrep.saveSteps = failing();
    await open(<RecipeStepsScreen recipeId={RID as never} />);
    await screen.findByDisplayValue('Fierbe laptele');
  }
  const saved = () => JSON.stringify(mockPorts.foodPrep.saveSteps?.mock.calls[0]?.[0]);
  const shownText = (n: number) => screen.getByLabelText(tPrep('food.steps.text', { n: String(n) }));

  it('saves the new order once, and a failure keeps the rows as typed', async () => {
    await editor();
    await press(tPrep('food.steps.downName', { n: '1' }));
    await press(tPrep('food.steps.save'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodPrep.saveSteps).toHaveBeenCalledTimes(1);
    expect(saved().indexOf('Adaugă fulgii')).toBeLessThan(saved().indexOf('Fierbe laptele'));
    expect(shownText(1)).toHaveProp('value', 'Adaugă fulgii');
    expect(shownText(2)).toHaveProp('value', 'Fierbe laptele');
  });
  it('saves without a removed step once', async () => {
    await editor();
    await press(tPrep('food.steps.removeName', { n: '1' }));
    await press(tPrep('food.steps.save'));
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(mockPorts.foodPrep.saveSteps).toHaveBeenCalledTimes(1);
    expect(saved()).not.toContain('Fierbe laptele');
    expect(saved()).toContain('Adaugă fulgii');
  });
});

describe('typed ingredient lines and the leave guard', () => {
  it('asks before leaving with unsent text', async () => {
    recipeReads();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await open(<RecipeBuilderScreen recipeId={null} />);
    await screen.findByLabelText(tLines('food.recipe.lines.label'));
    expect(state.guard?.active).toBe(false);
    await type(tLines('food.recipe.lines.label'), 'Fulgi 80 g');
    expect(state.guard?.active).toBe(true);
    await act(async () => state.guard?.callback({ data: { action: 'back' } }));
    expect(alert.mock.calls[0]?.[0]).toBe(t('form.discardText'));
  });
  it('turns a typed line into a row that joins the recipe on confirm', async () => {
    recipeReads();
    await open(<RecipeBuilderScreen recipeId={null} />);
    await type(tLines('food.recipe.lines.label'), 'Fulgi 80 g');
    await press(tLines('food.recipe.lines.parse'));
    const confirm = t('a11y.itemAction', { action: tLines('food.recipe.lines.confirm'), item: 'Fulgi 80 g' });
    await press(confirm);
    expect(screen.queryByRole('button', { name: confirm })).toBeNull();
    expect(
      screen.getByRole('button', { name: t('a11y.itemAction', { action: t('action.delete'), item: 'Fulgi' }) }),
    ).toBeTruthy();
  });
});

describe('tab and day links', () => {
  it.each([
    ['foods', tRecipe('food.recipe.tab.recipes'), '/food/recipes'],
    ['recipes', tRecipe('food.recipe.tab.foods'), '/food/personal-foods'],
  ] as const)('leaves the %s tab for the other one', async (current, label, path) => {
    await render(
      <ThemeProvider>
        <RecipeTabs current={current} />
      </ThemeProvider>,
    );
    await press(label);
    expect(router.replace).toHaveBeenCalledWith(path);
  });
  it.each([
    [tRecipe('food.recipe.tab.recipes'), 'push', '/food/recipes'],
    [tGrocery('food.grocery.title'), 'push', '/food/grocery'],
    [tPlan('food.plan.title'), 'navigate', '/food/plan'],
  ] as const)('the day link "%s" opens its screen', async (label, how, path) => {
    await render(
      <ThemeProvider>
        <MoreLinks date={TODAY} />
      </ThemeProvider>,
    );
    await press(label);
    expect(router[how]).toHaveBeenCalledWith(path);
  });
});

const per100g = { energyUnit: 'kcal', energy: '150', protein: '5', fat: '3', carbohydrate: '20' };
const amountLog = () => t('a11y.itemAction', { action: t('food.form.save'), item: 'Terci' });
async function recipeView() {
  recipeReads();
  mockPorts.foodRecipes.getPer100g = jest.fn(async () => ok(per100g));
  ports.foodData.getFoodDay = jest.fn(async () => err({ kind: 'offline' }));
  await open(<RecipeScreen recipeId={RID as never} />);
  await screen.findByLabelText(t('food.detail.portion'));
}

describe('logging a recipe', () => {
  it('saves the typed amount in grams', async () => {
    ports.foodData.saveFoodEntry = jest.fn(async () => ok({}));
    await recipeView();
    await type(t('food.detail.portion'), '120');
    await press(amountLog());
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    expect(ports.foodData.saveFoodEntry?.mock.calls[0]?.[0]).toMatchObject({
      recipeId: RID,
      basis: 'per_100_g',
      labelEnergyValue: '150',
      portionQuantity: '120',
      journalDate: TODAY,
    });
  });
  it('keeps the id of an unconfirmed portion log when an amount is logged in between', async () => {
    const send = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({}));
    ports.foodData.saveFoodEntry = send;
    await recipeView();
    const portionLog = tRecipe('food.recipe.perPortion.log');
    await press(portionLog);
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await type(t('food.detail.portion'), '120');
    await press(amountLog());
    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    await press(portionLog);
    await waitFor(() => expect(send).toHaveBeenCalledTimes(3));
    expect(opId(send, 1)).not.toBe(opId(send, 0));
    expect(opId(send, 2)).toBe(opId(send, 0));
  });
});

describe('an unconfirmed generated plan', () => {
  it('stays held after a retry that fails offline', async () => {
    planReads([]);
    const third = { id: 'abababab-abab-4bab-8bab-abababababab', label: 'Prânz', position: 3, revision: 4 };
    ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([...SLOTS, third]));
    mockPorts.foodPlans.savePlan = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(err({ kind: 'offline' }));
    await open(<PlanBuilderScreen variant="slots" grid={false} />);
    for (const [field, value] of [
      ['energy', '2000'],
      ['protein', '120'],
      ['carbs', '200'],
    ] as const) {
      await type(tPlan(`food.plan.generate.${field}`), value);
    }
    for (const box of screen.getAllByRole('checkbox', { name: /^Terci, / })) await fireEvent.press(box);
    await type(tPlan('food.plan.generate.portion', { recipe: 'Terci' }), '200');
    // A draft needs a day type for each of the seven days.
    for (const rest of screen.getAllByRole('radio', { name: tPlan('food.plan.generate.rest') })) {
      await fireEvent.press(rest);
    }
    await press(tPlan('food.plan.generate.submit'));
    await press(tPlan('food.plan.generate.save'));
    await waitFor(() => expect(mockPorts.foodPlans.savePlan).toHaveBeenCalledTimes(1));
    await press(tPlan('food.plan.generate.save'));
    await waitFor(() => expect(mockPorts.foodPlans.savePlan).toHaveBeenCalledTimes(2));
    expect(screen.getByLabelText(tPlan('food.plan.generate.energy'))).toHaveProp('editable', false);
    expect(screen.getByRole('button', { name: tPlan('food.plan.generate.submit') })).toBeDisabled();
    expect(screen.getByText(t('error.offlineWrite'))).toBeTruthy();
    expect(opId(mockPorts.foodPlans.savePlan, 1)).toBe(opId(mockPorts.foodPlans.savePlan, 0));
  });
});
