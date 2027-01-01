// Web food behaviour: focus after a removal or an undo, a recipe's cook time and cost, the meal-idea filters and the
// personal food code (F-028, not selected: stubbed on). Through the app, with the adapters' calls replaced.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tLines } from '@reps/i18n/food-lines';
import { tPrep } from '@reps/i18n/food-prep';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  catalogReads,
  foodPersonalFoods,
  foodPrep,
  foodRecipes,
  mealIdeasReads,
} from '../../../apps/web/src/domains/food/index.ts';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  delete (navigator as { mediaDevices?: unknown }).mediaDevices;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const DAY = '2026-12-08' as CivilDate;
const button = (name: string) => screen.getByRole('button', { name });
const own = (id: string, name: string, over: Partial<PersonalFood> = {}): PersonalFood =>
  ({
    id,
    name,
    basis: 'per_100_g',
    energyUnit: 'kcal',
    energyValue: '110',
    revision: 1,
    ...over,
  }) as unknown as PersonalFood;

function recipeStubs(foods: PersonalFood[] = [own('f1', 'Orez'), own('f2', 'Ceapă')]) {
  const recipe = { id: ID, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], sourceUrl: null, revision: 4 };
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([recipe as unknown as Recipe]));
  vi.spyOn(foodRecipes, 'listSummaries').mockImplementation(async () => ok([]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
  return vi.spyOn(foodRecipes, 'saveRecipe').mockImplementation(async () => ok(recipe as unknown as Recipe));
}

describe('focus after something leaves', () => {
  test('removing a step goes to the next step, removing the last one to “add”', async () => {
    recipeStubs();
    vi.spyOn(foodPrep, 'listSteps').mockImplementation(async () =>
      ok([
        { position: 1, text: 'Spală.', minutes: null },
        { position: 2, text: 'Fierbe.', minutes: null },
      ]),
    );
    const { user } = renderApp({ route: `/mancare/reteta/${ID}`, account: CLIENT });
    const remove = () => button(tPrep('food.steps.removeName', { n: '1' }));
    await screen.findByRole('button', { name: tPrep('food.steps.add') });
    await user.click(remove());
    const first = screen.getByRole('textbox', { name: tPrep('food.steps.text', { n: '1' }) }) as HTMLTextAreaElement;
    expect(first.value).toBe('Fierbe.');
    await waitFor(() => expect(document.activeElement).toBe(first));
    await user.click(remove());
    await waitFor(() => expect(document.activeElement).toBe(button(tPrep('food.steps.add'))));
  });

  test('confirming a proposed ingredient goes to the next row, discarding the last one to the typed lines', async () => {
    recipeStubs();
    const { user } = renderApp({ route: '/mancare/alimente-proprii?reteta=noua', account: CLIENT });
    const lines = () => screen.findByRole('textbox', { name: tLines('food.recipe.lines.label') });
    await user.type(await lines(), '300 g orez{Enter}100 g ceapă');
    await user.click(button(tLines('food.recipe.lines.parse')));
    const act = (key: 'confirm' | 'discard', item: string) =>
      button(t('a11y.itemAction', { action: tLines(`food.recipe.lines.${key}`), item }));
    await user.click(act('confirm', '300 g orez'));
    const list = screen.getByRole('list', { name: tLines('food.recipe.lines.proposed') });
    await waitFor(() => expect(list.contains(document.activeElement)).toBe(true));
    await user.click(act('discard', '100 g ceapă'));
    const typed = await lines();
    await waitFor(() => expect(document.activeElement).toBe(typed));
  });

  test('deleting a diary entry focuses its undo, undoing focuses the heading', async () => {
    const food = fakeFood();
    const entry = food.seed({ journalDate: DAY, energyValue: '90', foodName: 'Măr' });
    const { user } = renderApp({ route: `/mancare/intrare/${entry.id}`, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('action.delete') }));
    const dialog = await screen.findByRole('alertdialog', { name: t('food.delete.title') });
    await user.click(within(dialog).getByRole('button', { name: t('action.delete') }));
    const undo = await screen.findByRole('button', { name: t('action.undoDelete') });
    await waitFor(() => expect(document.activeElement).toBe(undo));
    await user.click(undo);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Măr' })));
  });
});

describe('a recipe’s cook time and cost', () => {
  test('a cook time that is not whole minutes is refused; valid ones are saved with the recipe', async () => {
    const save = recipeStubs();
    const { user } = renderApp({ route: '/mancare/alimente-proprii?reteta=noua', account: CLIENT });
    const field = (key: string) =>
      screen.findByRole('textbox', {
        name: new RegExp(`^${tRecipe(key as 'food.recipe.new').replace(/[()]/g, '.')}`),
      });
    const press = async (key: string) =>
      user.click(await screen.findByRole('button', { name: tRecipe(key as 'food.recipe.new') }));
    await user.type(await field('food.recipe.builder.name'), 'Pilaf');
    await user.type(await field('food.recipe.builder.weight'), '600');
    await press('food.recipe.builder.addIngredient');
    await user.selectOptions(
      await screen.findByRole('combobox', { name: new RegExp(tRecipe('food.recipe.builder.food')) }),
      'f1',
    );
    await user.type(await field('food.recipe.builder.grams'), '300');
    await press('food.recipe.builder.add');
    const minutes = await field('food.recipe.builder.cookMinutes');
    await user.type(minutes, '1,5');
    await press('food.recipe.builder.save');
    expect(screen.getByText(tRecipe('food.recipe.builder.cookMinutesWhole'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    await user.clear(minutes);
    await user.type(minutes, '25');
    await user.selectOptions(
      screen.getByRole('combobox', { name: tRecipe('food.recipe.builder.cost') }),
      t('food.ideas.cost.cheap'),
    );
    await press('food.recipe.builder.save');
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({ cookMinutes: 25, costLevel: 'cheap' });
  });
});

describe('meal-idea filters', () => {
  test('only an applied, valid filter is asked for; no match says it was the filters', async () => {
    const food = fakeFood();
    food.goals.push({
      id: 'g1' as Uuid,
      clientId: OWNER,
      setBy: OWNER,
      energy: { value: '2000' as Decimal, unit: 'kcal' },
      proteinG: null,
      fatG: null,
      carbohydrateG: null,
      effectiveFrom: '2026-12-01' as CivilDate,
      revision: 1,
    });
    const ideas = vi
      .spyOn(mealIdeasReads, 'getMealIdeas')
      .mockImplementation(async () =>
        ok({ kind: 'none', journalDate: DAY, energyUnit: 'kcal', remaining: '650' as Decimal, otherUnitRecipes: 0 }),
      );
    const { user } = renderApp({ route: `/mancare/idei?data=${DAY}`, account: CLIENT, data: { food } });
    await screen.findByRole('heading', { level: 2, name: t('food.ideas.remainingTitle') });
    const minutes = screen.getByRole('textbox', { name: t('food.ideas.filter.cookMinutes') });
    await user.type(minutes, '1,5');
    await user.click(button(t('food.ideas.filter.apply')));
    expect(screen.getByText(t('food.ideas.invalid.maxCookMinutes'))).toBeTruthy();
    await user.clear(minutes);
    await user.type(minutes, '30');
    await user.selectOptions(screen.getByRole('combobox', { name: t('food.ideas.filter.cost') }), 'medium');
    expect(ideas).toHaveBeenCalledTimes(1);
    await user.click(button(t('food.ideas.filter.apply')));
    expect(await screen.findByText(t('food.ideas.emptyFiltered'))).toBeTruthy();
    expect(ideas).toHaveBeenCalledTimes(2);
    expect(ideas.mock.calls[1]?.[0]).toMatchObject({ maxCookMinutes: 30, maxCostLevel: 'medium' });
  });
});

describe('personal food code (F-028 stubbed on)', () => {
  const CODE = '4006381333931';

  test('the typed code is saved with the food, and a code another food has is named', async () => {
    vi.stubGlobal('__FEATURE_F_028__', true);
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([]));
    const save = vi
      .spyOn(foodPersonalFoods, 'savePersonalFood')
      .mockImplementation(async () => err({ kind: 'invalid', field: 'code', code: 'duplicate' } as never));
    const { user } = renderApp({ route: '/mancare/alimente-proprii', account: CLIENT });
    await user.type(await screen.findByRole('textbox', { name: t('food.personal.name') }), 'Iaurt');
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.personal.energyValue') }), '60');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.type(screen.getByRole('textbox', { name: t('food.personal.code') }), CODE);
    await user.click(button(t('food.personal.save')));
    expect(await screen.findByText(t('food.personal.code.duplicate'))).toBeTruthy();
    expect(save.mock.calls[0]?.[0]).toMatchObject({ code: CODE });
  });

  test('a scanned code of my own food offers that food and asks no catalog', async () => {
    vi.stubGlobal('__FEATURE_F_028__', true);
    const detect = vi.fn(async () => [{ rawValue: CODE, format: 'ean_13' }]);
    vi.stubGlobal(
      'BarcodeDetector',
      class {
        detect = detect;
      },
    );
    const getUserMedia = async () => ({ getTracks: () => [{ stop: () => undefined }] });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
    vi.spyOn(HTMLMediaElement.prototype, 'readyState', 'get').mockReturnValue(4);
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    // Stored in the 14-digit form; the scan reads 13.
    vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () =>
      ok([own('f1', 'Iaurtul meu', { code: `0${CODE}` })]),
    );
    const lookup = vi.spyOn(catalogReads, 'lookupGtin');
    renderApp({ route: '/mancare/scaneaza', account: CLIENT, data: { food: fakeFood() } });
    const heading = await screen.findByRole('heading', { level: 2, name: t('food.scan.own') });
    // Audit fc4 B5 (UI-5): the result replaces the camera, so its heading takes focus.
    await waitFor(() => expect(document.activeElement).toBe(heading));
    expect(screen.getByText('Iaurtul meu')).toBeTruthy();
    expect(lookup).not.toHaveBeenCalled();
  });
});
