// Tasks 178, 179 and 183 (PT-239; F-114, F-127): the prep model (acceptance 1 to 4, T-056) and the prep adapter with
// the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { buildPrepSession, type PrepRead, type PrepStep } from '@reps/domain-food/model';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn(), callFunction: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
  callFunction: door.callFunction,
}));

const { foodPrep } = await import('@reps/domain-food');

const D = (v: string) => v as Decimal;
const step = (position: number, text: string, minutes: number | null = null): PrepStep => ({ position, text, minutes });
const recipe = (id: string, steps: PrepStep[], batchGrams = '100') => ({
  recipeId: id as Uuid,
  name: id,
  batchGrams: D(batchGrams),
  batchWeightGrams: D('100'),
  steps,
});
const read = (recipes: PrepRead['recipes'], ingredients: PrepRead['ingredients'] = []): PrepRead => ({
  planId: 'plan' as Uuid,
  recipes,
  ingredients,
});
const built = (input: PrepRead) => {
  const done = buildPrepSession(input);
  if (!done.ok) throw new Error(done.error.kind);
  return done.value;
};
const listed = (input: PrepRead) => built(input).tasks.map((t) => [t.text, t.recipes.map((r) => r.name)]);

describe('Task 178 buildPrepSession', () => {
  test('(1) a step shared by two recipes is listed once, ignoring case and spacing, at its earliest position', () => {
    const tasks = listed(
      read([
        recipe('a', [step(1, 'Taie ceapa.'), step(3, 'Spală  orezul.', 5)]),
        recipe('b', [step(2, ' spală orezul. ', 5)]),
      ]),
    );
    expect(tasks).toEqual([
      ['Taie ceapa.', ['a']],
      ['Spală  orezul.', ['a', 'b']],
    ]);
  });

  test('(1) the same text with other minutes, or written twice in one recipe, stays separate', () => {
    expect(listed(read([recipe('a', [step(1, 'Fierbe.', 5)]), recipe('b', [step(1, 'Fierbe.', 10)])]))).toHaveLength(2);
    const twice = built(
      read([recipe('a', [step(1, 'Amestecă.'), step(2, 'Amestecă.')]), recipe('b', [step(1, 'Amestecă.')])]),
    ).tasks;
    expect(twice.map((t) => t.recipes.map((r) => r.name))).toEqual([['a', 'b'], ['a']]);
    expect(new Set(twice.map((t) => t.key)).size).toBe(2);
  });

  test('(2) the order is the stored position; equal positions follow the order of the recipes', () => {
    const texts = listed(
      read([recipe('a', [step(3, 'a3'), step(1, 'a1')]), recipe('b', [step(2, 'b2'), step(1, 'b1')])]),
    ).map(([text]) => text);
    expect(texts).toEqual(['a1', 'b1', 'b2', 'a3']);
  });

  test('(3) batch and ingredient weights are whole grams, half up', () => {
    const session = built(
      read(
        [recipe('a', [], '600.5'), recipe('b', [], '99.49')],
        [{ foodId: 'f' as Uuid, name: 'Orez', grams: D('183.333333') }],
      ),
    );
    expect(session.batches.map((b) => b.batchGrams)).toEqual(['601', '99']);
    expect(session.ingredients.map((l) => l.grams)).toEqual(['183']);
    expect(session.tasks).toEqual([]);
  });

  test('(4) a plan with no recipes is a typed error', () => {
    expect(buildPrepSession(read([]))).toEqual({ ok: false, error: { kind: 'no_recipes' } });
  });
});

const ME = 'acc-1' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };

describe('foodPrep adapter', () => {
  beforeEach(() => {
    door.query.mockReset();
    door.runCommand.mockReset();
    door.callFunction.mockReset();
  });

  test('the steps are read for the own recipe and come in position order', async () => {
    door.query.mockResolvedValue({ ok: true, value: [step(2, 'doi'), step(1, 'unu')] });
    const done = await foodPrep.listSteps({ accountId: ME, recipeId: 'r' as Uuid });
    expect(door.query.mock.calls[0]?.[0]).toBe('food_recipe_steps');
    expect(door.query.mock.calls[0]?.[2]).toEqual({ client_id: ME, recipe_id: 'r' });
    expect(done.ok && done.value.map((s) => s.text)).toEqual(['unu', 'doi']);
  });

  test('the save sends the list and the held operation id through the step command', async () => {
    door.runCommand.mockResolvedValue({ ok: true, value: { recipeId: 'r', revision: 2 } });
    const input = { recipeId: 'r' as Uuid, baseRevision: 1, steps: [{ text: 'unu', minutes: null }] };
    await foodPrep.saveSteps(input, opts);
    expect(door.runCommand).toHaveBeenCalledWith('food_save_recipe_steps', { p_input: input }, opts);
  });

  test('the session answer is read with canonical decimals', async () => {
    door.callFunction.mockResolvedValue({
      kind: 'answer',
      body: {
        ok: true,
        value: read([recipe('a', [], '600.50')], [{ foodId: 'f' as Uuid, name: 'Orez', grams: D('10.00') }]),
      },
    });
    const done = await foodPrep.readSession({ planId: 'plan' as Uuid });
    expect(door.callFunction).toHaveBeenCalledWith('food_prep_session', { p_plan_id: 'plan' });
    expect(done.ok && [done.value.recipes[0]?.batchGrams, done.value.ingredients[0]?.grams]).toEqual(['600.5', '10']);
  });

  test('a plan that is not the owner’s answers not_found', async () => {
    door.callFunction.mockResolvedValue({ kind: 'answer', body: { ok: false, error: { kind: 'not_found' } } });
    expect(await foodPrep.readSession({ planId: 'plan' as Uuid })).toEqual({
      ok: false,
      error: { kind: 'not_found' },
    });
  });
});
