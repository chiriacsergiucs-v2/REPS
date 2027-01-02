// Audit batch C (S12, S27, S28): each screen that shows a count words it through pluralText, so 20 and over take "de".
// The wording itself is tested with pluralText; this checks the wiring of each screen. The recipe library, whose wording
// the web and the phone share, is in tests/app-core/recipe-library.test.ts.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('counts go through pluralText', () => {
  test.each([
    ['app/dashboard/widgets-catalogue.tsx', 'widgets.progress.weeks'],
    ['app/routes/week-parts.tsx', 'weekly.food.entries'],
    ['app/routes/week-parts.tsx', 'weekly.strength.sessions'],
    ['app/routes/week-parts.tsx', 'weekly.strength.sets'],
    ['app/routes/week-parts.tsx', 'weekly.strength.reps'],
    ['domains/strength/ui/PlacesScreen.tsx', 'strength.location.tags'],
    ['domains/food/ui/RecipeScreen.tsx', 'food.recipe.perPortion.intro'],
    ['domains/food/ui/TrendsScreen.tsx', 'food.trends.loggedOf'],
    ['domains/transfer/ui/UndoImport.tsx', 'import.undo.sets'],
    ['domains/transfer/ui/ExercisesScreen.tsx', 'import.exRows'],
  ])('%s %s', (file, key) => {
    const source = readFileSync(`apps/web/src/${file}`, 'utf8');
    expect(source).toMatch(new RegExp(`pluralText\\(\\s*t\\w*\\('${key.replaceAll('.', '\\.')}'`));
  });
});
