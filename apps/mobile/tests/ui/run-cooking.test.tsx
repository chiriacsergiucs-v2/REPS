// The shopping and cooking screens of the run (F-118 grocery list, F-114 prep session and recipe steps, F-127 kitchen
// mode). Loading, failed read with Retry, and each write with one operation id across a retry (ADR-010).
import { AccessibilityInfo } from 'react-native';
import { FID, RID, TODAY, mockPorts, opId, open, press, recipe, recipeReads, retry } from './run-mocks.ts';
import { t } from '@reps/i18n';
import { tGrocery } from '@reps/i18n/food-grocery';
import { tPrep } from '@reps/i18n/food-prep';
import { weekStartOf } from '@reps/domain-food';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { GroceryScreen } from '../../src/features/food/GroceryScreen.tsx';
import { KitchenModeScreen } from '../../src/features/food/KitchenModeScreen.tsx';
import { PrepSessionScreen } from '../../src/features/food/PrepSessionScreen.tsx';
import { RecipeStepsScreen } from '../../src/features/food/RecipeStepsScreen.tsx';
import { deferred } from './catchup-food-mocks.ts';
import { ACCOUNT_ID, err, ok } from './harness.tsx';

const unconfirmedThen = (value: unknown) =>
  jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok(value));
const readFails = () => jest.fn().mockResolvedValueOnce(err({ kind: 'invalid' }));
const PLAN = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const plan = { id: PLAN, weekStart: weekStartOf(TODAY), status: 'active', items: [], revision: 1 };

describe('grocery list', () => {
  const item = (checked: boolean) => ({
    id: '12121212-1212-4212-8212-121212121212',
    label: 'Lapte',
    quantity: '2',
    unit: 'g',
    checked,
    recipeId: null,
  });
  const list = (checked = false, revision = 1) => ({ id: 'l', clientId: ACCOUNT_ID, items: [item(checked)], revision });
  function reads(value: unknown = list()) {
    recipeReads();
    mockPorts.foodGrocery.readList = jest.fn(async () => ok(value));
    mockPorts.foodPlans.listPlans = jest.fn(async () => ok([plan]));
  }
  const box = () => screen.findByRole('checkbox', { name: /Lapte/ });

  it('shows the loading line', async () => {
    reads();
    mockPorts.foodGrocery.readList = jest.fn(() => deferred().promise);
    await open(<GroceryScreen />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error with Retry and reads again', async () => {
    reads();
    mockPorts.foodGrocery.readList = readFails().mockResolvedValue(ok(list()));
    await open(<GroceryScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: tGrocery('food.grocery.add') })).toBeNull();
    await retry();
    expect(await box()).toBeTruthy();
  });
  it('holds an unconfirmed tick, locks the list and resends the same id', async () => {
    reads();
    mockPorts.foodGrocery.checkItem = unconfirmedThen(list(true, 2));
    await open(<GroceryScreen />);
    await fireEvent.press(await box());
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    expect(await box()).toBeDisabled();
    await retry();
    await waitFor(() => expect(screen.queryByText(t('state.unconfirmed'))).toBeNull());
    const send = mockPorts.foodGrocery.checkItem;
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(await box()).toBeChecked();
  });
  it('names the recipes of the plan that gave no lines', async () => {
    reads(null);
    mockPorts.foodRecipes.listRecipes = jest.fn(async () => ok([recipe({ ingredients: [] })]));
    mockPorts.foodPlans.listPlans = jest.fn(async () => ok([{ ...plan, items: [{ recipeId: RID }] }]));
    mockPorts.foodGrocery.buildList = jest.fn(async () => ok(list()));
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.fromPlan'));
    expect(await screen.findByText(tGrocery('food.grocery.notIncluded', { names: 'Terci' }))).toBeTruthy();
  });
  it('a confirmed tick is not followed by a re-read', async () => {
    reads();
    mockPorts.foodGrocery.checkItem = jest.fn(async () => ok(list(true, 2)));
    await open(<GroceryScreen />);
    await fireEvent.press(await box());
    await waitFor(() => expect(screen.getByRole('checkbox', { name: /Lapte/ })).toBeChecked());
    expect(mockPorts.foodGrocery.readList).toHaveBeenCalledTimes(1);
  });
  it('fills an empty list from the plan of the week', async () => {
    reads(null);
    mockPorts.foodGrocery.buildList = jest.fn(async () => ok(list()));
    await open(<GroceryScreen />);
    await press(tGrocery('food.grocery.fromPlan'));
    await waitFor(() => expect(mockPorts.foodGrocery.buildList).toHaveBeenCalledTimes(1));
    expect(mockPorts.foodGrocery.buildList?.mock.calls[0]?.[0]).toEqual({ planId: PLAN });
  });
});

const steps = [
  { position: 1, text: 'Fierbe apa', minutes: 5 },
  { position: 2, text: 'Adaugă fulgii', minutes: null },
];

describe('prep session', () => {
  const session = {
    planId: PLAN,
    recipes: [{ recipeId: RID, name: 'Terci', batchGrams: '500', batchWeightGrams: '500', steps }],
    ingredients: [{ foodId: FID, name: 'Fulgi', grams: '100' }],
  };
  function reads(plans: unknown[] = [plan]) {
    mockPorts.foodPlans.listPlans = jest.fn(async () => ok(plans));
    mockPorts.foodPrep.readSession = jest.fn(async () => ok(session));
  }
  it('shows the loading line', async () => {
    mockPorts.foodPlans.listPlans = jest.fn(() => deferred().promise);
    await open(<PrepSessionScreen />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error with Retry, then the checklist that ticks without writing', async () => {
    reads();
    mockPorts.foodPrep.readSession = readFails().mockResolvedValue(ok(session));
    await open(<PrepSessionScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    const step = await screen.findByRole('checkbox', { name: 'Fierbe apa' });
    await fireEvent.press(step);
    expect(screen.getByRole('checkbox', { name: 'Fierbe apa' })).toBeChecked();
    expect(screen.getByText('Fulgi')).toBeTruthy();
  });
  it('says there is no plan for the week', async () => {
    reads([]);
    await open(<PrepSessionScreen />);
    expect(await screen.findByText(tPrep('food.prep.noPlan'))).toBeTruthy();
  });
});

describe('kitchen mode', () => {
  const view = () => open(<KitchenModeScreen recipeId={RID as never} />);
  it('shows the loading line', async () => {
    recipeReads();
    mockPorts.foodPrep.listSteps = jest.fn(() => deferred().promise);
    await view();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error with Retry, then steps with back, next and a timer', async () => {
    recipeReads();
    mockPorts.foodPrep.listSteps = readFails().mockResolvedValue(ok(steps));
    await view();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    expect(await screen.findByText('Fierbe apa')).toBeTruthy();
    expect(screen.getByRole('button', { name: tPrep('food.kitchen.back') })).toBeDisabled();
    await press(tPrep('food.kitchen.timer.start', { n: '5' }));
    expect(screen.getByRole('button', { name: tPrep('food.kitchen.timer.stop') })).toBeTruthy();
    await press(tPrep('food.kitchen.next'));
    expect(screen.getByText('Adaugă fulgii')).toBeTruthy();
    expect(screen.getByRole('button', { name: tPrep('food.kitchen.next') })).toBeDisabled();
    // The timer runs on across steps and names its own.
    expect(
      screen.getByText(new RegExp(`^${tPrep('food.kitchen.timer.stepLeft', { n: '1', time: '' }).trim()}`)),
    ).toBeTruthy();
    await press(tPrep('food.kitchen.back'));
    expect(screen.queryByRole('button', { name: tPrep('food.kitchen.timer.start', { n: '5' }) })).toBeNull();
    await press(tPrep('food.kitchen.timer.stop'));
    expect(screen.getByRole('button', { name: tPrep('food.kitchen.timer.start', { n: '5' }) })).toBeTruthy();
  });
});

describe('recipe steps', () => {
  const view = () => open(<RecipeStepsScreen recipeId={RID as never} />);
  const save = () => press(tPrep('food.steps.save'));
  it('shows the loading line', async () => {
    mockPorts.foodRecipes.listRecipes = jest.fn(() => deferred().promise);
    await view();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('shows the error of the steps read with Retry', async () => {
    recipeReads();
    mockPorts.foodPrep.listSteps = readFails().mockResolvedValue(ok(steps));
    await view();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    expect(await screen.findByDisplayValue('Fierbe apa')).toBeTruthy();
  });
  it('announces where a moved step went', async () => {
    recipeReads();
    mockPorts.foodPrep.listSteps = jest.fn(async () => ok(steps));
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await view();
    await screen.findByDisplayValue('Fierbe apa');
    const down = screen.getAllByRole('button', { name: new RegExp(tPrep('food.steps.down')) });
    await fireEvent.press(down[0] as never);
    const moved = tPrep('food.steps.moved', { from: '1', to: '2', total: '2' });
    await waitFor(() => expect(said.mock.calls.map(([text]) => text.trim())).toContain(moved));
  });
  it('saves the whole list once: a second Save after no answer resends the same id', async () => {
    recipeReads();
    mockPorts.foodPrep.listSteps = jest.fn(async () => ok(steps));
    mockPorts.foodPrep.saveSteps = unconfirmedThen({ recipeId: RID, revision: 4 });
    await view();
    await fireEvent.changeText(await screen.findByDisplayValue('Fierbe apa'), 'Fierbe laptele');
    await save();
    await waitFor(() => expect(mockPorts.foodPrep.saveSteps).toHaveBeenCalledTimes(1));
    await save();
    expect(await screen.findByText(tPrep('food.steps.saved'))).toBeTruthy();
    const send = mockPorts.foodPrep.saveSteps;
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send.mock.calls[1]?.[0]).toEqual(send.mock.calls[0]?.[0]);
  });
  it('after a stale revision reads it again and saves on the new one', async () => {
    recipeReads();
    mockPorts.foodRecipes.listRecipes = jest
      .fn()
      .mockResolvedValueOnce(ok([recipe()]))
      .mockResolvedValue(ok([recipe({ revision: 7 })]));
    mockPorts.foodPrep.listSteps = jest.fn(async () => ok(steps));
    mockPorts.foodPrep.saveSteps = jest
      .fn()
      .mockResolvedValueOnce(err({ kind: 'stale_revision' }))
      .mockResolvedValue(ok({ recipeId: RID, revision: 8 }));
    await view();
    await fireEvent.changeText(await screen.findByDisplayValue('Fierbe apa'), 'Fierbe laptele');
    await save();
    expect(await screen.findByText(tPrep('food.steps.stale'))).toBeTruthy();
    await save();
    expect(await screen.findByText(tPrep('food.steps.saved'))).toBeTruthy();
    expect(mockPorts.foodPrep.saveSteps?.mock.calls[1]?.[0]).toMatchObject({ baseRevision: 7 });
  });
});
