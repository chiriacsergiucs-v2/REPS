// The recipe screens of the run (F-099, F-115, F-119): list, view, builder and source link. Loading, failed read with
// Retry, and each write with one operation id across a retry (ADR-010).
import { AccessibilityInfo } from 'react-native';
import { FID, RID, TODAY, mockPorts, oats, opId, open, press, recipe, recipeReads, retry } from './run-mocks.ts';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tRunA } from '@reps/i18n/run-a';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { RecipeBuilderScreen } from '../../src/features/food/RecipeBuilderScreen.tsx';
import { RecipeLinkScreen } from '../../src/features/food/RecipeLinkScreen.tsx';
import { RecipeListScreen } from '../../src/features/food/RecipeListScreen.tsx';
import { RecipeScreen } from '../../src/features/food/RecipeScreen.tsx';
import { deferred, ports, state } from './catchup-food-mocks.ts';
import { err, ok } from './harness.tsx';

const unconfirmedThen = (value: unknown) =>
  jest
    .fn()
    .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
    .mockResolvedValue(ok(value));
const readFails = () => jest.fn().mockResolvedValueOnce(err({ kind: 'invalid' }));

describe('recipes list', () => {
  it('shows loading, then the error with Retry, then the recipes, and opens one', async () => {
    recipeReads();
    mockPorts.foodRecipes.listRecipes = readFails().mockResolvedValue(ok([recipe()]));
    await open(<RecipeListScreen />);
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    expect(screen.queryByText(tRecipe('food.recipe.list.empty'))).toBeNull();
    await retry();
    await fireEvent.press(await screen.findByText('Terci'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/food/recipe', params: { id: RID } });
  });
  it('shows the loading line while the read is out', async () => {
    recipeReads();
    mockPorts.foodRecipes.listRecipes = jest.fn(() => deferred().promise);
    await open(<RecipeListScreen />);
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
});

describe('recipe view', () => {
  const view = () => open(<RecipeScreen recipeId={RID as never} />);

  it('shows loading, then the error with Retry, then the recipe', async () => {
    recipeReads();
    mockPorts.foodRecipes.listRecipes = readFails().mockResolvedValue(ok([recipe()]));
    await view();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    expect(await screen.findByText('Fulgi')).toBeTruthy();
  });
  it('shows the loading line', async () => {
    recipeReads();
    mockPorts.foodRecipes.getNutrition = jest.fn(() => deferred().promise);
    await view();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('says an unknown recipe is not found', async () => {
    recipeReads([]);
    await view();
    expect(await screen.findByText(t('notFound.title'))).toBeTruthy();
  });
  it('keeps the text of a copied recipe under its own heading once it has rows', async () => {
    recipeReads([recipe({ copiedLines: ['Ovăz: 50 g'] } as never)]);
    await view();
    expect(await screen.findByText(tRecipe('food.recipe.copiedLines'))).toBeTruthy();
    expect(screen.getByText('Ovăz: 50 g')).toBeTruthy();
  });
  it('logs one portion once: a retry sends the same operation id and entry', async () => {
    recipeReads();
    ports.foodData.saveFoodEntry = unconfirmedThen({});
    ports.foodData.getFoodDay = jest.fn(async () => err({ kind: 'offline' }));
    await view();
    const log = tRecipe('food.recipe.perPortion.log');
    await press(log);
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await press(log);
    expect(await screen.findByText(t('food.saved'))).toBeTruthy();
    const send = ports.foodData.saveFoodEntry;
    expect(send).toHaveBeenCalledTimes(2);
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send?.mock.calls[1]?.[0]).toEqual(send?.mock.calls[0]?.[0]);
    expect(send?.mock.calls[0]?.[0]).toMatchObject({ recipeId: RID, journalDate: TODAY });
  });
  it('does not send offline', async () => {
    recipeReads();
    state.online = false;
    await view();
    await press(tRecipe('food.recipe.perPortion.log'));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(ports.foodData.saveFoodEntry).toBeUndefined();
  });
});

describe('recipe builder', () => {
  const edit = () => open(<RecipeBuilderScreen recipeId={RID as never} />);
  const save = () => press(tRecipe('food.recipe.builder.save'));

  it('shows loading, then the error with Retry, then the form', async () => {
    recipeReads();
    ports.foodPersonalFoods.listPersonalFoods = readFails().mockResolvedValue(ok([oats]));
    await edit();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    expect(await screen.findByDisplayValue('Terci')).toBeTruthy();
  });
  it('shows the loading line', async () => {
    recipeReads();
    ports.foodPersonalFoods.listPersonalFoods = jest.fn(() => deferred<never>().promise);
    await edit();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('keeps the values and resends the same id and payload after an unconfirmed save', async () => {
    recipeReads();
    mockPorts.foodRecipes.saveRecipe = unconfirmedThen(recipe({ revision: 4 }));
    await edit();
    await fireEvent.changeText(await screen.findByDisplayValue('Terci'), 'Terci dulce');
    await save();
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    expect(screen.getByLabelText(tRecipe('food.recipe.builder.name'))).toHaveProp('editable', false);
    await retry();
    const send = mockPorts.foodRecipes.saveRecipe;
    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect(send).toHaveBeenCalledTimes(2);
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send.mock.calls[1]?.[0]).toEqual(send.mock.calls[0]?.[0]);
    expect(send.mock.calls[0]?.[0]).toMatchObject({ recipeId: RID, baseRevision: 3, name: 'Terci dulce' });
  });
  it('refuses an empty name again on every submit and sends nothing', async () => {
    recipeReads();
    const said = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions');
    await edit();
    await fireEvent.changeText(await screen.findByDisplayValue('Terci'), '');
    const nameError = () =>
      said.mock.calls.filter(([text]) => text.includes(tRecipe('food.recipe.builder.nameRequired')));
    await save();
    expect(await screen.findAllByText(tRecipe('food.recipe.builder.nameRequired'))).not.toHaveLength(0);
    const first = nameError().length;
    await save();
    expect(nameError().length).toBeGreaterThan(first);
    expect(mockPorts.foodRecipes.saveRecipe).toBeUndefined();
  });
  it('locks the fields while the save is in flight', async () => {
    recipeReads();
    mockPorts.foodRecipes.saveRecipe = jest.fn(() => deferred<never>().promise);
    await edit();
    await fireEvent.changeText(await screen.findByDisplayValue('Terci'), 'Terci dulce');
    await save();
    expect(screen.getByLabelText(tRecipe('food.recipe.builder.name'))).toHaveProp('editable', false);
  });
  it('builds a new recipe from an ingredient picked in the sheet', async () => {
    recipeReads();
    mockPorts.foodRecipes.saveRecipe = jest.fn(async () => ok(recipe()));
    await open(<RecipeBuilderScreen recipeId={null} />);
    await fireEvent.changeText(await screen.findByLabelText(tRecipe('food.recipe.builder.name')), 'Nou');
    await press(tRecipe('food.recipe.builder.addIngredient'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Fulgi' }));
    await fireEvent.changeText(screen.getByLabelText(tRecipe('food.recipe.builder.grams')), '80');
    await press(tRecipe('food.recipe.builder.add'));
    await fireEvent.changeText(screen.getByLabelText(tRecipe('food.recipe.builder.weight')), '200');
    await save();
    await waitFor(() => expect(mockPorts.foodRecipes.saveRecipe).toHaveBeenCalledTimes(1));
    expect(mockPorts.foodRecipes.saveRecipe?.mock.calls[0]?.[0]).toMatchObject({
      name: 'Nou',
      ingredients: [{ foodId: FID, grams: '80' }],
    });
  });
});

describe('recipe source link', () => {
  const link = () => open(<RecipeLinkScreen recipeId={RID as never} />);

  it('shows loading, then the error with Retry, then the form', async () => {
    recipeReads();
    mockPorts.foodRecipes.listRecipes = readFails().mockResolvedValue(ok([recipe()]));
    await link();
    expect(await screen.findByText(t('error.generic'))).toBeTruthy();
    await retry();
    expect(await screen.findByLabelText(tRunA('food.recipe.sourceUrl'))).toBeTruthy();
  });
  it('shows the loading line', async () => {
    mockPorts.foodRecipes.listRecipes = jest.fn(() => deferred().promise);
    await link();
    expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  });
  it('saves the address once: a retry sends the same id and payload', async () => {
    recipeReads();
    const url = 'https://exemplu.ro/terci';
    mockPorts.foodRecipes.saveRecipe = unconfirmedThen(recipe({ sourceUrl: url, revision: 4 }));
    await link();
    await fireEvent.changeText(await screen.findByLabelText(tRunA('food.recipe.sourceUrl')), url);
    await press(tRunA('food.recipe.link.save'));
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await retry();
    expect(await screen.findByText(tRunA('food.recipe.link.saved'))).toBeTruthy();
    const send = mockPorts.foodRecipes.saveRecipe;
    expect(opId(send, 1)).toBe(opId(send, 0));
    expect(send.mock.calls[1]?.[0]).toEqual(send.mock.calls[0]?.[0]);
  });
});
