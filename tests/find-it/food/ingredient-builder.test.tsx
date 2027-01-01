// Tasks 441, 442 and 418 (typed, pasted and dictated ingredient lines in the recipe builder; the voice control). A line
// becomes a proposed row, the client confirms each one, an unrecognised one stays as written, and on a browser without
// on-device recognition the control says so while typing still works. The recogniser is a fake.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tLines } from '@reps/i18n/food-lines';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodPersonalFoods, foodRecipes } from '../../../apps/web/src/domains/food/index.ts';
import { VoiceInput } from '../../../apps/web/src/domains/food/ui/VoiceInput.tsx';
import { axeViolations, CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const food = (id: string, name: string): PersonalFood =>
  ({ id, name, basis: 'per_100_g', energyUnit: 'kcal', energyValue: '110', revision: 1 }) as unknown as PersonalFood;

function stub() {
  const foods = [food('f1', 'Orez'), food('f2', 'Ceapă')];
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listIngredientNames').mockImplementation(async () => ok(foods));
  vi.spyOn(foodRecipes, 'listRecipes').mockImplementation(async () => ok([]));
  vi.spyOn(foodRecipes, 'listSummaries').mockImplementation(async () => ok([]));
  vi.spyOn(foodRecipes, 'getNutrition').mockImplementation(async () => ok(null));
  return vi
    .spyOn(foodRecipes, 'saveRecipe')
    .mockImplementation(async () => ok({ id: 'r' as Uuid } as unknown as Recipe));
}

/** An on-device recogniser that hears `text`. */
function speech(text: string) {
  class Fake {
    static available = async () => 'available';
    processLocally = false;
    onresult: ((e: unknown) => void) | null = null;
    start() {
      queueMicrotask(() => this.onresult?.({ results: [[{ transcript: text }]] }));
    }
    abort() {}
  }
  vi.stubGlobal('SpeechRecognition', Fake);
}

const lines = () => screen.getByRole('textbox', { name: tLines('food.recipe.lines.label') }) as HTMLTextAreaElement;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const confirmName = (item: string) => t('a11y.itemAction', { action: tLines('food.recipe.lines.confirm'), item });
const open = async () => {
  const app = renderApp({ route: '/mancare/alimente-proprii?reteta=noua', account: CLIENT });
  await screen.findByRole('textbox', { name: tLines('food.recipe.lines.label') });
  return app;
};
const field = (key: string) =>
  screen.getByRole('textbox', { name: new RegExp(`^${tRecipe(key as 'food.recipe.new').replace(/[()]/g, '.')}`) });

describe('Task 441 ingredient lines', () => {
  test('a pasted list proposes rows; an unrecognised one is kept as written and cannot be confirmed', async () => {
    stub();
    const { user } = await open();
    await user.click(lines());
    await user.paste('300 g orez\nun praf de ceva');
    await user.click(button(tLines('food.recipe.lines.parse')));
    expect(screen.getByText('300 g orez')).toBeTruthy();
    expect(screen.getByText('un praf de ceva')).toBeTruthy();
    expect(screen.getAllByText(tLines('food.recipe.lines.unresolved')).length).toBeGreaterThan(0);
    const bad = button(confirmName('un praf de ceva'));
    expect(bad.getAttribute('aria-disabled')).toBe('true');
    expect(button(confirmName('300 g orez')).getAttribute('aria-disabled')).toBeNull();
    expect(await axeViolations()).toEqual([]);
  });

  test('nothing is saved while a row waits for confirmation; a confirmed row is saved with its line', async () => {
    const save = stub();
    const { user } = await open();
    await user.type(field('food.recipe.builder.name'), 'Pilaf');
    await user.type(field('food.recipe.builder.weight'), '600');
    await user.type(lines(), '300 g orez');
    await user.click(button(tLines('food.recipe.lines.parse')));
    await user.click(button(tRecipe('food.recipe.builder.save')));
    expect(screen.getByText(tRecipe('food.recipe.builder.linesPending' as 'food.recipe.new'))).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    await user.click(button(confirmName('300 g orez')));
    // 300 g at 110 kcal per 100 g over 2 portions, rounded once.
    await user.type(field('food.recipe.builder.portions'), '2');
    expect(screen.getByText(tLines('food.recipe.lines.perPortion', { energy: '165 kcal' }))).toBeTruthy();
    await user.click(button(tRecipe('food.recipe.builder.save')));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0]?.[0]).toMatchObject({
      ingredients: [{ foodId: 'f1', grams: '300' }],
      ingredientLines: ['300 g orez'],
    });
  });
});

describe('Task 442 dictation', () => {
  test('dictated text joins the typed lines and still needs confirming', async () => {
    speech('200 g ceapă');
    const save = stub();
    const { user } = await open();
    await user.type(lines(), '300 g orez');
    await user.click(button(tLines('food.recipe.dictate')));
    await waitFor(() => expect(lines().value).toBe('300 g orez\n200 g ceapă'));
    expect(screen.queryByRole('button', { name: confirmName('200 g ceapă') })).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  test('without recognition the control says so in Romanian and typing still works', async () => {
    stub();
    const { user } = await open();
    await user.click(button(tLines('food.recipe.dictate')));
    expect(await screen.findByText(tLines('food.voice.unsupported'))).toBeTruthy();
    await user.type(lines(), '300 g orez');
    await user.click(button(tLines('food.recipe.lines.parse')));
    expect(button(confirmName('300 g orez'))).toBeTruthy();
  });
});

describe('Task 418 the voice control', () => {
  test('hands over the recognised text and logs none of it', async () => {
    const logs = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) => vi.spyOn(console, m));
    const onText = vi.fn();
    render(<VoiceInput onText={onText} recognise={async () => ok('REPS-MARKER-0418')} />);
    await userEvent.setup().click(button(tLines('food.voice.start')));
    expect(onText).toHaveBeenCalledWith('REPS-MARKER-0418');
    expect(JSON.stringify(logs.flatMap((l) => l.mock.calls))).not.toContain('REPS-MARKER');
  });

  test('a refused microphone is said', async () => {
    render(<VoiceInput onText={vi.fn()} recognise={async () => err({ kind: 'denied' })} />);
    await userEvent.setup().click(button(tLines('food.voice.start')));
    expect((await screen.findByRole('status')).textContent).toBe(tLines('food.voice.denied'));
  });

  test('stopping, or leaving the screen, stops the microphone and adds no text', async () => {
    const signals: AbortSignal[] = [];
    const onText = vi.fn();
    const view = render(
      <VoiceInput
        onText={onText}
        recognise={(signal) => {
          signals.push(signal);
          return new Promise(() => undefined);
        }}
      />,
    );
    const user = userEvent.setup();
    await user.click(button(tLines('food.voice.start')));
    await user.click(button(tLines('food.voice.stop')));
    expect(signals[0]?.aborted).toBe(true);
    await user.click(button(tLines('food.voice.start')));
    view.unmount();
    expect(signals[1]?.aborted).toBe(true);
    expect(onText).not.toHaveBeenCalled();
  });
});
