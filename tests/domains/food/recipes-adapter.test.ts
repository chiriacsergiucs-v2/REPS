// Task 144 (PT-205; PF-004, F-099; C-FO-65): the recipes adapter with the backend door faked.
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { IanaZone } from '@reps/shared/time';
import type { RecipeError, RecipeInput } from '@reps/domain-food';

const door = vi.hoisted(() => ({ query: vi.fn(), runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  query: door.query,
  runCommand: door.runCommand,
}));

const { foodRecipes } = await import('@reps/domain-food');

const D = (v: string) => v as Decimal;
const ME = 'acc-1' as AccountId;
const opts = { operationId: 'op-1' as OperationId, accountId: ME };

const lineRow = (position: number, grams: string) => ({ foodId: `food-${position}` as Uuid, position, grams });
const recipeRow = (id: string, createdAt: string, clientId = ME, ingredients = [lineRow(1, '5')]) => ({
  id: id as Uuid,
  clientId,
  name: id,
  batchWeightGrams: '1250.50',
  createdAt,
  updatedAt: null,
  revision: 1,
  sourceUrl: null as string | null,
  cookMinutes: null as number | null,
  costLevel: null as string | null,
  ingredients,
});

beforeEach(() => {
  door.query.mockReset();
  door.runCommand.mockReset();
});

describe('foodRecipes reads', () => {
  test('the read filters on the own client id, foreign rows are dropped and lines come in position order', async () => {
    door.query.mockResolvedValue({
      ok: true,
      value: [
        recipeRow('b', '2026-12-02T00:00:00.000Z'),
        recipeRow('a', '2026-12-01T00:00:00.000Z', ME, [lineRow(2, '10.00'), lineRow(1, '300.50')]),
        recipeRow('client', '2026-12-01T00:00:00.000Z', 'other' as AccountId),
      ],
    });
    const done = await foodRecipes.listRecipes({ accountId: ME });
    expect(door.query.mock.calls.map((c) => [c[0], c[2]])).toEqual([['food_recipes', { client_id: ME }]]);
    expect(done.ok && done.value.map((r) => r.id)).toEqual(['a', 'b']);
    expect(done.ok && done.value[0]).toMatchObject({
      batchWeightGrams: '1250.5',
      ingredients: [
        { foodId: 'food-1', grams: '300.5' },
        { foodId: 'food-2', grams: '10' },
      ],
    });
    expect(done.ok && done.value[0]?.ingredients[0]).not.toHaveProperty('position');
  });

  test('the read asks for the source link, cook time and cost level and passes them on', async () => {
    const row = { ...recipeRow('a', '2026-12-01T00:00:00.000Z'), sourceUrl: 'https://example.test/r' };
    door.query.mockResolvedValue({ ok: true, value: [{ ...row, cookMinutes: 25, costLevel: 'medium' }] });
    const done = await foodRecipes.listRecipes({ accountId: ME });
    const columns = String(door.query.mock.calls[0]?.[1]);
    for (const column of ['sourceUrl:source_url', 'cookMinutes:cook_minutes', 'costLevel:cost_level'])
      expect(columns).toContain(column);
    expect(done.ok && done.value[0]).toMatchObject({
      sourceUrl: 'https://example.test/r',
      cookMinutes: 25,
      costLevel: 'medium',
    });
  });

  test('a failed read is a read error, not an empty list', async () => {
    door.query.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    expect((await foodRecipes.listRecipes({ accountId: ME })).ok).toBe(false);
  });
});

describe('foodRecipes save', () => {
  const values = {
    name: 'Ciorbă',
    batchWeightGrams: D('1250.5'),
    ingredients: [{ foodId: 'f' as Uuid, grams: D('90') }],
  };
  const saved = { ...recipeRow('r', '2026-12-01T00:00:00.000Z'), ingredients: [{ foodId: 'f', grams: '90' }] };

  test('a create sends entryZone, a retry sends the same operation id and input', async () => {
    door.runCommand.mockResolvedValueOnce({ ok: false, error: { kind: 'unconfirmed' } });
    door.runCommand.mockResolvedValueOnce({ ok: true, value: saved });
    const input = { ...values, entryZone: 'Europe/Bucharest' as IanaZone };
    expect(await foodRecipes.saveRecipe(input, opts)).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
    const done = await foodRecipes.saveRecipe(input, opts);
    expect(done.ok && done.value).toMatchObject({ batchWeightGrams: '1250.5', ingredients: values.ingredients });
    expect(door.runCommand.mock.calls[0]).toEqual(['food_save_recipe', { p_recipe: input }, opts]);
    expect(door.runCommand.mock.calls[1]).toEqual(door.runCommand.mock.calls[0]);
  });

  test('the optional fields are sent as given, null included, and their refusals are passed on', async () => {
    const error = { kind: 'invalid', field: 'sourceUrl', code: 'invalid' } satisfies RecipeError;
    door.runCommand.mockResolvedValueOnce({ ok: false, error });
    const input: RecipeInput = {
      ...values,
      recipeId: 'r' as Uuid,
      baseRevision: 1,
      sourceUrl: 'http://example.test',
      cookMinutes: null,
      costLevel: 'cheap',
    };
    expect(await foodRecipes.saveRecipe(input, opts)).toEqual({ ok: false, error });
    expect(door.runCommand.mock.calls[0]?.[1]).toEqual({ p_recipe: input });
  });

  test('a replace sends the recipe id and base revision; a typed refusal is passed on', async () => {
    const error = { kind: 'invalid', field: 'grams', code: 'positive', line: 1 };
    door.runCommand.mockResolvedValueOnce({ ok: false, error });
    const input = { ...values, recipeId: 'r' as Uuid, baseRevision: 1 };
    expect(await foodRecipes.saveRecipe(input, opts)).toEqual({ ok: false, error });
    expect(door.runCommand.mock.calls[0]).toEqual(['food_save_recipe', { p_recipe: input }, opts]);
  });
});

// Task 440: the instructions and ingredient lines are mapped through the read and the save.
describe('foodRecipes instructions and ingredient lines', () => {
  const extra = { instructions: 'Fierbe orezul.', ingredientLines: ['300 g orez'] };

  test('the read asks for both columns and returns them as stored', async () => {
    door.query.mockResolvedValue({ ok: true, value: [{ ...recipeRow('a', '2026-12-01T00:00:00.000Z'), ...extra }] });
    const done = await foodRecipes.listRecipes({ accountId: ME });
    expect(door.query.mock.calls[0]?.[1]).toContain('instructions,ingredientLines:ingredient_lines');
    expect(done.ok && done.value[0]).toMatchObject(extra);
  });

  test('a save sends them as given, null included', async () => {
    door.runCommand.mockResolvedValue({ ok: false, error: { kind: 'offline' } });
    const input = { name: 'a', ingredientLines: null, instructions: 'x' } as unknown as RecipeInput;
    await foodRecipes.saveRecipe(input, opts);
    expect(JSON.stringify(door.runCommand.mock.calls[0]?.[1])).toContain('"ingredientLines":null');
    expect(JSON.stringify(door.runCommand.mock.calls[0]?.[1])).toContain('"instructions":"x"');
  });
});
