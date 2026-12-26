// The recipe wording and checks both apps share (ADR-041; F-099, F-115).
import { describe, expect, test } from 'vitest';
import {
  entryValue,
  RECIPE_COOK_MINUTES,
  RECIPE_PORTIONS,
  recipeDraftOf,
  recipeExtraFields,
  recipeFailMessage,
  recipeLineText,
  recipePortionEnergy,
  recipeProblemTexts,
  storedLinesStale,
  type RecipeDraft,
} from '@reps/app-core/recipe';
import type { PersonalFood, Recipe } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';

const D = (v: string) => v as Decimal;
const food = { id: 'f', name: 'Orez', basis: 'per_100_g', energyUnit: 'kcal', energyValue: D('110') };
const foods = new Map([['f', food as unknown as PersonalFood]]);
const recipe = (over: Partial<Recipe> = {}) =>
  ({
    name: 'Pilaf',
    batchWeightGrams: D('900.5'),
    cookMinutes: null,
    costLevel: null,
    ingredients: [{ foodId: 'f', grams: D('300.5') }],
    ...over,
  }) as unknown as Recipe;
const draft = (over: Partial<RecipeDraft> = {}): RecipeDraft => ({ ...recipeDraftOf(null, null), ...over });

describe('recipe draft', () => {
  test('a new recipe starts empty', () => {
    expect(recipeDraftOf(null, null)).toEqual({
      name: '',
      weight: '',
      portions: '',
      cookMinutes: '',
      costLevel: '',
      lines: [],
      typed: '',
      pending: [],
    });
  });

  test('stored values are written with the decimal comma; texts belong to rows only when one per ingredient', () => {
    const done = recipeDraftOf(recipe({ cookMinutes: 0, ingredientLines: ['300 g orez'] }), 4);
    expect(done).toMatchObject({ weight: '900,5', portions: '4', cookMinutes: '0' });
    expect(done.lines).toEqual([{ foodId: 'f', grams: '300,5', text: '300 g orez' }]);
    const stale = recipe({ ingredientLines: ['a', 'b'] });
    expect(recipeDraftOf(stale, null).lines).toEqual([{ foodId: 'f', grams: '300,5' }]);
    expect(storedLinesStale(stale)).toBe(true);
    expect(storedLinesStale(recipe({ ingredientLines: ['a'] }))).toBe(false);
    expect(storedLinesStale(recipe())).toBe(false);
    expect(storedLinesStale(null)).toBe(false);
  });
});

describe('recipeExtraFields', () => {
  const names = new Map([['f', 'Orez']]);
  const empty = { draft: draft(), staleLines: false };

  test('nothing typed and nothing stored sends nothing', () => {
    expect(recipeExtraFields(draft(), empty, names, true)).toEqual({});
  });

  test('typed values are sent; an emptied stored one is sent as null', () => {
    expect(recipeExtraFields(draft({ cookMinutes: ' 20 ', costLevel: 'cheap' }), empty, names, true)).toEqual({
      cookMinutes: 20,
      costLevel: 'cheap',
    });
    const stored = { draft: draft({ cookMinutes: '20', costLevel: 'cheap' }), staleLines: false };
    expect(recipeExtraFields(draft(), stored, names, true)).toEqual({ cookMinutes: null, costLevel: null });
  });

  test('a hand-added row is written like the typed ones', () => {
    const lines = [
      { foodId: 'f' as never, grams: '100', text: 'o cană de orez' },
      { foodId: 'f' as never, grams: '50' },
    ];
    expect(recipeExtraFields(draft({ lines }), empty, names, true)).toEqual({
      ingredientLines: ['o cană de orez', '50 g Orez'],
    });
    expect(recipeExtraFields(draft({ lines }), empty, names, false)).toEqual({});
  });

  test('stored or stale texts are cleared once no row carries one', () => {
    const lines = [{ foodId: 'f' as never, grams: '100' }];
    const stored = { draft: draft({ lines: [{ foodId: 'f' as never, grams: '300', text: 'x' }] }), staleLines: false };
    expect(recipeExtraFields(draft({ lines }), stored, names, true)).toEqual({ ingredientLines: null });
    const stale = { draft: draft({ lines }), staleLines: true };
    expect(recipeExtraFields(draft({ lines }), stale, names, true)).toEqual({});
    expect(recipeExtraFields(draft({ lines: [] }), stale, names, true)).toEqual({ ingredientLines: null });
  });
});

describe('recipe texts', () => {
  test('one portion is the batch energy over a whole portions count', () => {
    const lines = [{ foodId: 'f' as never, grams: '300' }];
    expect(recipePortionEnergy(draft({ lines, portions: '2' }), foods)).toContain('165');
    for (const portions of ['', '0', '1,5']) expect(recipePortionEnergy(draft({ lines, portions }), foods)).toBeNull();
    expect(
      recipePortionEnergy(draft({ lines: [{ foodId: 'f' as never, grams: '' }], portions: '2' }), foods),
    ).toBeNull();
  });

  test('a line shows the typed text when it is not a number, and energy only for a known food', () => {
    expect(recipeLineText(undefined, 'abc')).toBe('abc g');
    expect(recipeLineText(undefined, '12,5')).toBe('12,5 g');
    expect(recipeLineText(food as unknown as PersonalFood, '300')).toMatch(/^300 g · 330\s?kcal$/);
  });

  test('portions and cook minutes accept whole numbers as typed', () => {
    expect(['1', '12'].every((v) => RECIPE_PORTIONS.test(v))).toBe(true);
    expect(['0', '01', '1,5', ''].some((v) => RECIPE_PORTIONS.test(v))).toBe(false);
    expect(RECIPE_COOK_MINUTES.test('0')).toBe(true);
    expect(RECIPE_COOK_MINUTES.test('-1')).toBe(false);
  });

  test('entry values keep at most 12 decimals', () => {
    expect(entryValue(D('0.1234567890125'))).toMatch(/^0\.123456789012|^0\.123456789013/);
  });

  test('problems and failures map to their message keys', () => {
    expect(
      recipeProblemTexts([{ field: 'name' }, { field: 'batchWeightGrams' }, { field: 'ingredients' }] as never),
    ).toEqual({
      name: 'food.recipe.builder.nameRequired',
      weight: 'food.recipe.builder.weightPositive',
      ingredients: 'food.recipe.builder.ingredientsRequired',
    });
    expect(recipeFailMessage({ kind: 'stale_revision' } as never)).toBe('conflict.title');
    expect(recipeFailMessage({ kind: 'invalid', code: 'too_many' } as never)).toBe('food.limit.rows');
    expect(recipeFailMessage({ kind: 'invalid', code: 'x' } as never)).toBe('food.personal.invalid');
    expect(recipeFailMessage({ kind: 'not_found' } as never)).toBe('error.generic');
  });
});
