// Recipe wording and checks the web and the Expo app share (ADR-041; F-099, F-115): the list's energy line, the builder's
// field errors and ingredient line, and the values of one portion as an entry takes them.
import type { CommandError } from '@reps/backend';
import {
  recipeTotals,
  roundOnce,
  type PersonalFood,
  type RecipeError,
  type RecipeProblem,
  type RecipeSummary,
} from '@reps/domain-food';
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tRecipe, type FoodRecipeKey } from '@reps/i18n/food-recipe';
import { decimalText, energyText } from './food.ts';

/** A per-portion value of the view as an entry takes it: at most 12 decimals, as the plan's entries are rounded. */
export const entryValue = (value: Decimal): Decimal =>
  roundOnce({ numerator: value, denominator: '1' as Decimal }, 12);

/** A recipe row's energy: per portion, or per 100 g cooked where no portions count is set. */
export const recipeMetaText = (summary: RecipeSummary): string =>
  tRecipe(summary.per === 'portion' ? 'food.recipe.list.perPortion' : 'food.recipe.list.per100g', {
    energy: energyText(summary.energy, summary.energyUnit),
  });

/** A whole portions count as typed. */
export const RECIPE_PORTIONS = /^[1-9]\d{0,8}$/;

export type RecipeFormErrors = Partial<
  Record<'name' | 'ingredients' | 'weight' | 'portions', FoodRecipeKey | MessageKey>
>;

/** The text of a key that is in either table. */
export const recipeText = (key: FoodRecipeKey | MessageKey): string =>
  key.startsWith('food.recipe.') ? tRecipe(key as 'food.recipe.new') : t(key as MessageKey);

export function recipeProblemTexts(problems: readonly RecipeProblem[]): RecipeFormErrors {
  const errors: RecipeFormErrors = {};
  for (const { field } of problems) {
    if (field === 'name') errors.name = 'food.recipe.builder.nameRequired';
    if (field === 'batchWeightGrams') errors.weight = 'food.recipe.builder.weightPositive';
    if (field === 'ingredients') errors.ingredients = 'food.recipe.builder.ingredientsRequired';
  }
  return errors;
}

export function recipeFailMessage(error: CommandError<RecipeError>): MessageKey {
  const base = baseCommandMessage(error);
  if (base) return base;
  if (error.kind === 'stale_revision') return 'conflict.title';
  if (error.kind === 'invalid' && 'code' in error && error.code === 'too_many') return 'food.limit.rows';
  return error.kind === 'invalid' ? 'food.personal.invalid' : 'error.generic';
}

/** "300 g · 330 kcal": the amount as typed, and the energy of it where the food is known. */
export function recipeLineText(food: PersonalFood | undefined, typed: string): string {
  const grams = parseDecimalRo(typed);
  if (!grams.ok) return `${typed} ${t('food.measure.g')}`;
  const amount = `${decimalText(grams.value)} ${t('food.measure.g')}`;
  const totals = food ? recipeTotals([{ food, grams: grams.value }]) : null;
  if (!totals?.ok) return amount;
  const energy = roundOnce({ numerator: totals.value.energyValue, denominator: '1' as Decimal }, 0);
  return `${amount} · ${energyText(energy, totals.value.energyUnit)}`;
}
