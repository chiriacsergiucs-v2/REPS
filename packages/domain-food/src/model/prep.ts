// Prep model (Task 178, PT-239; F-114 Batch-prep plan): one prep session from the recipes of a meal plan. The order is
// the stored position (Question 103's computed rule needs step kinds the owner has not confirmed, ADR-039 decision 4);
// steps at the same position follow the order of the recipes. A step is shared when two recipes hold the same text
// (ignoring case and spacing) and the same minutes: it is listed once, at its earliest position.
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { roundOnce } from './recipe.ts';

export type PrepStep = { position: number; text: string; minutes: number | null };

/** What `food_prep_session` answers (C-FO-99). */
export type PrepRead = {
  planId: Uuid;
  recipes: { recipeId: Uuid; name: string; batchGrams: Decimal; batchWeightGrams: Decimal; steps: PrepStep[] }[];
  ingredients: { foodId: Uuid; name: string; grams: Decimal }[];
};

export type PrepBatch = { recipeId: Uuid; name: string; batchGrams: Decimal };

export type PrepTask = {
  key: string;
  text: string;
  minutes: number | null;
  recipes: { recipeId: Uuid; name: string }[];
};

export type PrepSession = {
  planId: Uuid;
  batches: PrepBatch[];
  tasks: PrepTask[];
  ingredients: PrepRead['ingredients'];
};

export type PrepError = { kind: 'no_recipes' };

const wholeGrams = (grams: Decimal): Decimal => roundOnce({ numerator: grams, denominator: '1' as Decimal }, 0);

const sameStep = (step: PrepStep): string =>
  JSON.stringify([step.text.trim().replace(/\s+/g, ' ').toLocaleLowerCase('ro-RO'), step.minutes]);

export function buildPrepSession(read: PrepRead): Result<PrepSession, PrepError> {
  if (read.recipes.length === 0) return err({ kind: 'no_recipes' });
  const found = new Map<string, PrepTask & { position: number; recipeAt: number }>();
  read.recipes.forEach(({ recipeId, name, steps }, recipeAt) => {
    // A step written twice in one recipe stays two steps; only different recipes share one.
    const seen = new Map<string, number>();
    for (const step of [...steps].sort((a, b) => a.position - b.position)) {
      const same = sameStep(step);
      const nth = seen.get(same) ?? 0;
      seen.set(same, nth + 1);
      const key = `${nth}:${same}`;
      const task = found.get(key);
      if (task) {
        task.recipes.push({ recipeId, name });
        task.position = Math.min(task.position, step.position);
      } else {
        found.set(key, {
          key,
          text: step.text,
          minutes: step.minutes,
          recipes: [{ recipeId, name }],
          position: step.position,
          recipeAt,
        });
      }
    }
  });
  return ok({
    planId: read.planId,
    batches: read.recipes.map(({ recipeId, name, batchGrams }) => ({
      recipeId,
      name,
      batchGrams: wholeGrams(batchGrams),
    })),
    tasks: [...found.values()]
      .sort((a, b) => a.position - b.position || a.recipeAt - b.recipeAt)
      .map(({ key, text, minutes, recipes }) => ({ key, text, minutes, recipes })),
    ingredients: read.ingredients.map((line) => ({ ...line, grams: wholeGrams(line.grams) })),
  });
}
