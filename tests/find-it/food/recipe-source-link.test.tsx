// Task 280 (F-119): the recipe source link screen SCR-092 and the anchor, T-178 (the address is never fetched) and
// T-201 (absent with F-119 off); and audit N55: a recipe whose values cannot be derived says so and offers no log
// button. The recipe adapter is the app's own object with its calls replaced.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import { tRunA } from '@reps/i18n/run-a';
import type { Recipe, RecipeInput } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const URL_TEXT = 'https://example.test/pilaf';
const recipe = (sourceUrl: string | null, revision = 1) =>
  ({
    id: ID,
    name: 'Pilaf',
    batchWeightGrams: '600',
    ingredients: [],
    sourceUrl,
    revision,
  }) as unknown as Recipe;

type Sent = { operationId: string; input: RecipeInput };

function server(sourceUrl: string | null = null) {
  const state = { recipe: recipe(sourceUrl), sent: [] as Sent[] };
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([state.recipe]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
  const save = vi.spyOn(foodRecipes, 'saveRecipe').mockImplementation(async (input, opts) => {
    state.sent.push({ operationId: opts.operationId, input });
    state.recipe = recipe(input.sourceUrl ?? null, state.recipe.revision + 1);
    return ok(state.recipe);
  });
  return { state, save };
}

const field = () => screen.findByRole('textbox', { name: tRunA('food.recipe.sourceUrl') });
const saveButton = () => screen.getByRole('button', { name: tRunA('food.recipe.link.save') });
const openAnchor = () => screen.queryByRole('link', { name: tRunA('food.recipe.link.open') });

describe.each(WIDTHS)('SCR-092 recipe link at %i px', (width) => {
  const link = () => renderApp({ route: `/mancare/reteta/${ID}/link`, width, account: CLIENT });
  const detail = () => renderApp({ route: `/mancare/reteta/${ID}`, width, account: CLIENT });

  test('the recipe screen opens the saved address in a new tab with no handle back, and never fetches it', async () => {
    server(URL_TEXT);
    const fetched = vi.spyOn(globalThis, 'fetch');
    detail();
    const anchor = await screen.findByRole('link', { name: tRunA('food.recipe.openSource') });
    expect(anchor.getAttribute('href')).toBe(URL_TEXT);
    expect(anchor.getAttribute('target')).toBe('_blank');
    expect(anchor.getAttribute('rel')).toBe('noopener noreferrer');
    const way = screen.getByRole('link', { name: tRunA('food.recipe.link.title') });
    expect(way.getAttribute('href')?.endsWith(`/mancare/reteta/${ID}/link`)).toBe(true);
    expect(fetched).not.toHaveBeenCalled();
  });

  test('an address is saved with the recipe, shown, and then removed', async () => {
    const { state } = server();
    const { user } = link();
    await user.type(await field(), URL_TEXT);
    expect(openAnchor()).toBeNull();
    await user.click(saveButton());
    expect(await screen.findByText(tRunA('food.recipe.link.saved'))).toBeTruthy();
    expect(state.sent[0]?.input).toMatchObject({ recipeId: ID, baseRevision: 1, sourceUrl: URL_TEXT });
    expect(openAnchor()?.getAttribute('href')).toBe(URL_TEXT);
    await user.click(screen.getByRole('button', { name: tRunA('food.recipe.link.delete') }));
    expect(await screen.findByText(tRunA('food.recipe.link.deleted'))).toBeTruthy();
    expect(state.sent[1]?.input).toMatchObject({ baseRevision: 2, sourceUrl: null });
    expect(openAnchor()).toBeNull();
  });

  test('a refused address is marked on its field and kept', async () => {
    const { save } = server();
    save.mockImplementation(async () => err({ kind: 'invalid', field: 'sourceUrl', code: 'format' } as never));
    const { user } = link();
    await user.type(await field(), 'pilaf');
    await user.click(saveButton());
    expect(await screen.findByText(tRunA('food.recipe.link.invalid'))).toBeTruthy();
    const input = (await field()) as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.value).toBe('pilaf');
  });

  test('a lost answer is retried with the same operation id', async () => {
    const { state, save } = server();
    save.mockImplementationOnce(async (input, opts) => {
      state.sent.push({ operationId: opts.operationId, input });
      return err({ kind: 'unconfirmed' });
    });
    const { user } = link();
    await user.type(await field(), URL_TEXT);
    await user.click(saveButton());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(tRunA('food.recipe.link.saved'))).toBeTruthy();
    expect(state.sent[1]).toEqual(state.sent[0]);
  });

  test('offline nothing is sent', async () => {
    const { save } = server();
    const { user } = link();
    await user.type(await field(), URL_TEXT);
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    window.dispatchEvent(new Event('offline'));
    await screen.findByText(t('banner.offline'));
    await user.click(saveButton());
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
  });

  test('T-201 with F-119 off the route is not found', async () => {
    vi.stubGlobal('__FEATURE_F_119__', false);
    server(URL_TEXT);
    link();
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });

  test('T-201 with F-119 off the recipe screen has neither the anchor nor the way to it', async () => {
    vi.stubGlobal('__FEATURE_F_119__', false);
    server(URL_TEXT);
    detail();
    expect(await screen.findByRole('heading', { level: 1, name: 'Pilaf' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tRunA('food.recipe.openSource') })).toBeNull();
    expect(screen.queryByRole('link', { name: tRunA('food.recipe.link.title') })).toBeNull();
  });

  test('N55 a recipe without values says they cannot be calculated and offers no log button', async () => {
    server();
    detail();
    expect(await screen.findByText(tRecipe('food.recipe.perPortion.none'))).toBeTruthy();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: tRecipe('food.recipe.perPortion.log') })).toBeNull(),
    );
    expect(screen.queryByRole('button', { name: new RegExp(`^${t('food.form.save')}`) })).toBeNull();
  });
});
