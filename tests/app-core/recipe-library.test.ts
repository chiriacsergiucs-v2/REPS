// The recipe library wording both apps share (ADR-041; F-128, SCR-101).
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { libraryAmountText, libraryMetaText } from '@reps/app-core/recipe-library';
import type { LibraryRecipe } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';

const recipe = (portions: number) =>
  ({
    portions,
    cookMinutes: null,
    energyPerPortion: '110' as Decimal,
    energyUnit: 'kcal',
  }) as unknown as LibraryRecipe;

describe('recipe library wording', () => {
  test.each([
    [1, '1 porție'],
    [2, '2 porții'],
    [20, '20 de porții'],
  ])('%i portions', (portions, text) => {
    expect(libraryMetaText(recipe(portions)).split(' · ')[0]).toBe(text);
  });

  test('an ingredient measured in 20 servings', () => {
    const line = { quantity: '20', measure: 'serving' } as unknown as LibraryRecipe['ingredients'][number];
    expect(libraryAmountText(line)).toBe('20 de porții');
  });

  test.each([
    'apps/web/src/domains/food/ui/RecipeLibraryScreen.tsx',
    'apps/mobile/src/features/food/RecipeLibraryScreen.tsx',
    'apps/mobile/src/features/food/LibraryRecipeScreen.tsx',
  ])('%s shows it', (file) => {
    const source = readFileSync(file, 'utf8');
    expect(source).toMatch(/import \{[^}]*\blibraryMetaText\b[^}]*\} from '@reps\/app-core\/recipe-library'/);
    expect(source).toMatch(/\blibraryMetaText\(recipe\)/);
  });
});
