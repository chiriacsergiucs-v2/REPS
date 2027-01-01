// Tasks 179 and 183 (PT-240, PT-244; F-114, F-127): the prep session SCR-087, the step editor on SCR-088 and kitchen
// mode SCR-100, through the app. The adapters are the app's own objects with their calls replaced.
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import type { MealPlan, PrepRead, PrepStep, Recipe, RecipeStepsInput } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodPlans, foodPrep, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { signalEnd } from '../../../apps/web/src/platform/end-signal.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

vi.mock('../../../apps/web/src/platform/end-signal.ts', () => ({ prepareEndSound: vi.fn(), signalEnd: vi.fn() }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ID = 'cccccccc-1111-4000-8000-000000000001' as Uuid;
const step = (position: number, text: string, minutes: number | null = null): PrepStep => ({ position, text, minutes });

function server(steps: PrepStep[]) {
  const state = { steps, sent: [] as { operationId: string; input: RecipeStepsInput }[] };
  const recipe = { id: ID, name: 'Pilaf', batchWeightGrams: '600', ingredients: [], sourceUrl: null, revision: 4 };
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([recipe as unknown as Recipe]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'getPer100g').mockImplementation(async () => ok(null));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok([]));
  vi.spyOn(foodPrep, 'listSteps').mockImplementation(async () => ok(state.steps));
  const save = vi.spyOn(foodPrep, 'saveSteps').mockImplementation(async (input, opts) => {
    state.sent.push({ operationId: opts.operationId, input });
    return ok({ recipeId: ID, revision: input.baseRevision + 1 });
  });
  return { state, save };
}

const button = (name: string) => screen.getByRole('button', { name });

describe.each(WIDTHS)('SCR-088 step editor at %i px', (width) => {
  const open = () => renderApp({ route: `/mancare/reteta/${ID}`, width, account: CLIENT });
  const text = (n: number) =>
    screen.getByRole('textbox', { name: tPrep('food.steps.text', { n: String(n) }) }) as HTMLTextAreaElement;
  const save = () => button(tPrep('food.steps.save'));

  test('steps are added, reordered, removed and saved as one list in the shown order', async () => {
    const { state } = server([step(1, 'Spală.', 5), step(2, 'Fierbe.')]);
    const { user } = open();
    await screen.findByRole('button', { name: tPrep('food.steps.add') });
    await user.click(button(tPrep('food.steps.downName', { n: '1' })));
    expect([text(1).value, text(2).value]).toEqual(['Fierbe.', 'Spală.']);
    await user.click(button(tPrep('food.steps.add')));
    await user.type(text(3), '  Servește. ');
    await user.click(button(tPrep('food.steps.removeName', { n: '1' })));
    await user.click(save());
    expect(await screen.findByText(tPrep('food.steps.saved'))).toBeTruthy();
    expect(state.sent[0]?.input).toEqual({
      recipeId: ID,
      baseRevision: 4,
      steps: [
        { text: 'Spală.', minutes: 5 },
        { text: 'Servește.', minutes: null },
      ],
    });
  });

  test('an empty step is marked and nothing is sent', async () => {
    const { save: sent } = server([]);
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: tPrep('food.steps.add') }));
    await user.click(save());
    expect(await screen.findByText(tPrep('food.steps.textRequired'))).toBeTruthy();
    expect(sent).not.toHaveBeenCalled();
  });

  test('a lost answer is retried with the same operation id; the next save uses the new revision', async () => {
    const { state, save: sent } = server([step(1, 'Spală.')]);
    sent.mockImplementationOnce(async (input, opts) => {
      state.sent.push({ operationId: opts.operationId, input });
      return err({ kind: 'unconfirmed' });
    });
    const { user } = open();
    await screen.findByRole('button', { name: tPrep('food.steps.add') });
    await user.click(save());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(save());
    expect(await screen.findByText(tPrep('food.steps.saved'))).toBeTruthy();
    expect(state.sent[1]).toEqual(state.sent[0]);
    await user.type(text(1), ' Bine.');
    await user.click(save());
    await waitFor(() => expect(state.sent).toHaveLength(3));
    expect(state.sent[2]?.input.baseRevision).toBe(5);
    expect(state.sent[2]?.operationId).not.toBe(state.sent[0]?.operationId);
  });

  test('a stale recipe says so and keeps the typed text', async () => {
    const { save: sent } = server([step(1, 'Spală.')]);
    sent.mockImplementation(async () => err({ kind: 'stale_revision' } as never));
    const { user } = open();
    await screen.findByRole('button', { name: tPrep('food.steps.add') });
    await user.type(text(1), ' Bine.');
    await user.click(save());
    expect(await screen.findByText(tPrep('food.steps.stale'))).toBeTruthy();
    expect(text(1).value).toBe('Spală. Bine.');
  });
});

describe.each(WIDTHS)('SCR-100 kitchen mode at %i px', (width) => {
  const open = () => renderApp({ route: `/mancare/reteta/${ID}/gatit`, width, account: CLIENT });
  const position = (n: number, total: number) => tPrep('food.kitchen.position', { n: String(n), total: String(total) });

  test('one step at a time, back and next locked at the ends', async () => {
    server([step(1, 'Spală.'), step(2, 'Fierbe.')]);
    const { user } = open();
    expect(await screen.findByText('Spală.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Pilaf' })).toBeTruthy();
    expect(screen.queryByText('Fierbe.')).toBeNull();
    expect(screen.getByText(position(1, 2))).toBeTruthy();
    expect(button(tPrep('food.kitchen.back')).getAttribute('aria-disabled')).toBe('true');
    await user.click(button(tPrep('food.kitchen.next')));
    expect(screen.getByText('Fierbe.')).toBeTruthy();
    expect(screen.queryByText('Spală.')).toBeNull();
    expect(button(tPrep('food.kitchen.next')).getAttribute('aria-disabled')).toBe('true');
    await user.click(button(tPrep('food.kitchen.back')));
    expect(screen.getByText(position(1, 2))).toBeTruthy();
  });

  test('a step with minutes has a timer that keeps running on other steps', async () => {
    server([step(1, 'Fierbe.', 2), step(2, 'Servește.')]);
    const { user } = open();
    await screen.findByText('Fierbe.');
    const start = tPrep('food.kitchen.timer.start', { n: '2' });
    await user.click(button(start));
    expect(screen.getByText(tPrep('food.kitchen.timer.left', { time: '2:00' }))).toBeTruthy();
    expect(document.activeElement).toBe(button(tPrep('food.kitchen.timer.stop')));
    await user.click(button(tPrep('food.kitchen.next')));
    expect(screen.getByText(/Pasul 1/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: start })).toBeNull();
    await user.click(button(tPrep('food.kitchen.back')));
    expect(screen.queryByRole('button', { name: start })).toBeNull();
    await user.click(button(tPrep('food.kitchen.timer.stop')));
    expect(document.activeElement).toBe(button(start));
  });

  test('the end of the time is announced', async () => {
    vi.mocked(signalEnd).mockClear();
    server([step(1, 'Fierbe.', 1)]);
    const { user } = open();
    await screen.findByText('Fierbe.');
    await user.click(button(tPrep('food.kitchen.timer.start', { n: '1' })));
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + 61_000);
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    act(() => void document.dispatchEvent(new Event('visibilitychange')));
    vi.useRealTimers();
    expect(screen.getByText(tPrep('food.kitchen.timer.done'))).toBeTruthy();
    // One signal per end, however often the screen renders after it.
    expect(vi.mocked(signalEnd)).toHaveBeenCalledTimes(1);
  });

  test('a recipe without steps says so', async () => {
    server([]);
    open();
    expect(await screen.findByText(tPrep('food.kitchen.empty'))).toBeTruthy();
  });

  test('a recipe that is not the owner’s is not found', async () => {
    server([]);
    vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([]));
    open();
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
  });
});

describe.each(WIDTHS)('SCR-087 prep session at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/plan/pregatire', width, account: CLIENT });
  const PLAN = { id: 'plan-1', weekStart: '2026-12-07', status: 'active', revision: 1, items: [] };
  const session = (recipes: PrepRead['recipes']): PrepRead =>
    ({
      planId: 'plan-1',
      recipes,
      ingredients: recipes.length ? [{ foodId: 'f1', name: 'Orez', grams: '183.4' }] : [],
    }) as unknown as PrepRead;
  const of = (name: string, steps: PrepStep[]) =>
    ({ recipeId: name, name, batchGrams: '600', batchWeightGrams: '600', steps }) as never;

  function plans(read: PrepRead, list: unknown[] = [PLAN]) {
    vi.spyOn(foodPlans, 'listPlans').mockImplementation(async () => ok(list as MealPlan[]));
    return vi.spyOn(foodPrep, 'readSession').mockImplementation(async () => ok(read));
  }

  test('a shared step is one tickable line, with the batches and ingredients in whole grams', async () => {
    const readSession = plans(session([of('Alfa', [step(1, 'Spală.', 5)]), of('Beta', [step(1, 'Spală.', 5)])]));
    const { user } = open();
    const box = (await screen.findByRole('checkbox', { name: /Spală\./ })) as HTMLInputElement;
    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByText(`${tPrep('food.prep.minutes', { n: '5' })} · Alfa · Beta`)).toBeTruthy();
    expect(screen.getByRole('link', { name: tPrep('food.prep.batch', { grams: '600', name: 'Alfa' }) })).toBeTruthy();
    expect(screen.getByText(`183 ${t('food.measure.g')}`)).toBeTruthy();
    expect(readSession).toHaveBeenCalledWith({ planId: 'plan-1' });
    await user.click(box);
    expect(box.checked).toBe(true);
    await user.click(box);
    expect(box.checked).toBe(false);
  });

  test('no plan this week offers the way to the plan and reads no session', async () => {
    const readSession = plans(session([]), [{ ...PLAN, weekStart: '2026-11-30' }]);
    open();
    expect(await screen.findByText(tPrep('food.prep.noPlan'))).toBeTruthy();
    expect(screen.getByRole('link', { name: tPrep('food.prep.toPlan') })).toBeTruthy();
    expect(readSession).not.toHaveBeenCalled();
  });

  test('a plan with no recipes, and recipes with no steps, each say so', async () => {
    plans(session([]));
    const first = open();
    expect(await screen.findByText(tPrep('food.prep.noRecipes'))).toBeTruthy();
    first.unmount();
    plans(session([of('Alfa', [])]));
    open();
    expect(await screen.findByText(tPrep('food.prep.noSteps'))).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
