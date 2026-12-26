// Prep adapter (Tasks 177 to 179, 183; F-114, F-127): the owner's recipe steps under row-level security, the step write
// (C-FO-100 `food_save_recipe_steps`, through `runCommand`; the caller holds the operation id and passes the same one on
// a retry, ADR-010) and the prep session read of a plan (C-FO-99). Imports only the backend door and the kernel (EN-3).
import { callFunction, query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { canonicalDecimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { PrepRead, PrepStep } from '../model/prep.ts';
import { type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_recipe_steps';

export type RecipeStepsInput = {
  recipeId: Uuid;
  baseRevision: number;
  steps: { text: string; minutes: number | null }[];
};

export type RecipeStepsSaved = { recipeId: Uuid; revision: number };

export type RecipeStepsError =
  | (Invalid<'recipeId' | 'baseRevision' | 'steps' | 'text' | 'minutes'> & { line?: number })
  | NotFound
  | StaleRevision<unknown>
  | CommonCommandError;

export interface FoodPrep {
  /** The steps of one of the owner's recipes, in their stored order. */
  listSteps(input: { accountId: AccountId; recipeId: Uuid }): Promise<Result<PrepStep[], ReadError>>;
  /** C-FO-100: replaces the recipe's steps; a step's position is its place in the list. */
  saveSteps(
    input: RecipeStepsInput,
    opts: CommandOptions,
  ): Promise<Result<RecipeStepsSaved, CommandError<RecipeStepsError>>>;
  /** C-FO-99. */
  readSession(input: { planId: Uuid }): Promise<Result<PrepRead, ReadError | { kind: 'not_found' }>>;
}

export const foodPrep: FoodPrep = {
  async listSteps({ accountId, recipeId }) {
    const rows = await query<PrepStep>('food_recipe_steps', 'position,text,minutes', {
      client_id: accountId,
      recipe_id: recipeId,
    });
    if (!rows.ok) return err(readError(rows.error));
    return ok([...rows.value].sort((a, b) => a.position - b.position));
  },
  saveSteps: (input, opts) => runCommand<RecipeStepsSaved, RecipeStepsError>(SAVE, { p_input: input }, opts),
  async readSession({ planId }) {
    const outcome = await callFunction('food_prep_session', { p_plan_id: planId });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok: true; value: PrepRead } | { ok: false; error: { kind: string } };
    if (!body.ok) {
      // A refusal the database names is definite; only an answer with no known kind stays unconfirmed (QG-15).
      const { kind } = body.error;
      return err({ kind: kind === 'not_found' || kind === 'unauthenticated' ? kind : 'unconfirmed' });
    }
    const { value } = body;
    return ok({
      planId: value.planId,
      recipes: value.recipes.map((recipe) => ({
        ...recipe,
        batchGrams: canonicalDecimal(recipe.batchGrams),
        // Null for a copied library recipe, which has no weighed batch (C-FO-101).
        batchWeightGrams: recipe.batchWeightGrams === null ? null : canonicalDecimal(recipe.batchWeightGrams),
      })),
      ingredients: value.ingredients.map((line) => ({ ...line, grams: canonicalDecimal(line.grams) })),
    });
  },
};
