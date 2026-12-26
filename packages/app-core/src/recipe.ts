// Recipe wording and checks the web and the Expo app share (ADR-041; F-099, F-115): the list's energy line, the builder's
// field errors and ingredient line, and the values of one portion as an entry takes them.
import type { CommandError } from '@reps/backend';
import type { Uuid } from '@reps/shared/ids';
import {
  recipeTotals,
  roundOnce,
  type CostLevel,
  type PersonalFood,
  type Recipe,
  type RecipeError,
  type RecipeProblem,
  type RecipeSummary,
} from '@reps/domain-food';
import { inputText, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import { t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tRecipe, type FoodRecipeKey } from '@reps/i18n/food-recipe';
import { decimalText, energyText } from './food.ts';

/** A per-portion value of the view as an entry takes it: at most 12 decimals, as the plan's entries are rounded. */
export const entryValue = (value: Decimal): Decimal => roundOnce({ numerator: value, denominator: '1' as Decimal }, 12);

/** A recipe row's energy: per portion, or per 100 g cooked where no portions count is set. */
export const recipeMetaText = (summary: RecipeSummary): string =>
  tRecipe(summary.per === 'portion' ? 'food.recipe.list.perPortion' : 'food.recipe.list.per100g', {
    energy: energyText(summary.energy, summary.energyUnit),
  });

/** A whole portions count as typed. */
export const RECIPE_PORTIONS = /^[1-9]\d{0,8}$/;
/** Whole cook minutes as typed. */
export const RECIPE_COOK_MINUTES = /^\d{1,9}$/;
export const RECIPE_COST_LEVELS: ReadonlyArray<CostLevel> = ['cheap', 'medium', 'expensive'];

/** `text`: the ingredient line the client confirmed, where the row came from one. */
export type RecipeDraftLine = { foodId: Uuid; grams: string; text?: string };
/** A proposed row not yet confirmed; `foodId` is empty and `grams` blank where the line was not recognised. */
export type PendingLine = { key: number; text: string; foodId: string; grams: string };
export type RecipeDraft = {
  name: string;
  weight: string;
  portions: string;
  cookMinutes: string;
  costLevel: CostLevel | '';
  lines: RecipeDraftLine[];
  typed: string;
  pending: PendingLine[];
};

/** The builder's starting values: the stored recipe's, or empty ones for a new recipe. */
export const recipeDraftOf = (recipe: Recipe | null, portions: number | null): RecipeDraft => ({
  name: recipe?.name ?? '',
  weight: recipe?.batchWeightGrams ? inputText(recipe.batchWeightGrams) : '',
  portions: portions === null ? '' : String(portions),
  cookMinutes: recipe?.cookMinutes == null ? '' : String(recipe.cookMinutes),
  costLevel: recipe?.costLevel ?? '',
  lines:
    recipe?.ingredients.map((l, at) => {
      // Stored texts belong to rows only when there is one per ingredient.
      const text =
        recipe.ingredientLines?.length === recipe.ingredients.length ? recipe.ingredientLines[at] : undefined;
      return { foodId: l.foodId, grams: inputText(l.grams), ...(text === undefined ? {} : { text }) };
    }) ?? [],
  typed: '',
  pending: [],
});

/** Stored texts that do not match the ingredients one for one (ERR-10). */
export const storedLinesStale = (recipe: Recipe | null): boolean =>
  recipe?.ingredientLines != null && recipe.ingredientLines.length !== recipe.ingredients.length;

/** The stored texts follow the rows; a row added by hand is written the same way. */
function recipeIngredientLines(
  draft: RecipeDraft,
  start: { draft: RecipeDraft; staleLines: boolean },
  names: ReadonlyMap<string, string>,
): { ingredientLines?: string[] | null } {
  // A copied library recipe has its lines as text only (C-FO-101): no save replaces or clears them.
  if (start.staleLines && start.draft.lines.length === 0) return {};
  if (draft.lines.some((l) => l.text !== undefined)) {
    return {
      ingredientLines: draft.lines.map(
        (l) => l.text ?? `${l.grams} ${t('food.measure.g')} ${names.get(l.foodId) ?? ''}`.trim(),
      ),
    };
  }
  if (start.draft.lines.some((l) => l.text !== undefined)) return { ingredientLines: null };
  // Stored texts that did not match the ingredients were not loaded: once the rows change they are cleared.
  return start.staleLines && JSON.stringify(draft.lines) !== JSON.stringify(start.draft.lines)
    ? { ingredientLines: null }
    : {};
}

/**
 * The optional fields of a save. A replace keeps a left-out field, so an emptied one that was stored is sent as null.
 * `withLines` is false in a build without the typed ingredient builder.
 */
export function recipeExtraFields(
  draft: RecipeDraft,
  start: { draft: RecipeDraft; staleLines: boolean },
  names: ReadonlyMap<string, string>,
  withLines: boolean,
): { ingredientLines?: string[] | null; cookMinutes?: number | null; costLevel?: CostLevel | null } {
  const minutes = draft.cookMinutes.trim();
  return {
    ...(withLines ? recipeIngredientLines(draft, start, names) : {}),
    ...(minutes !== '' || start.draft.cookMinutes !== ''
      ? { cookMinutes: minutes === '' ? null : Number(minutes) }
      : {}),
    ...(draft.costLevel !== '' || start.draft.costLevel !== '' ? { costLevel: draft.costLevel || null } : {}),
  };
}

/** The energy of one portion of the confirmed rows: the batch total over the portions, rounded once (BR-006). */
export function recipePortionEnergy(draft: RecipeDraft, foods: ReadonlyMap<string, PersonalFood>): string | null {
  const portions = draft.portions.trim();
  if (!RECIPE_PORTIONS.test(portions)) return null;
  const lines = draft.lines.flatMap((line) => {
    const food = foods.get(line.foodId);
    const grams = parseDecimalRo(line.grams);
    return food && grams.ok ? [{ food, grams: grams.value }] : [];
  });
  if (lines.length !== draft.lines.length) return null;
  const totals = recipeTotals(lines);
  if (!totals.ok) return null;
  const { energyValue, energyUnit } = totals.value;
  const energy = roundOnce({ numerator: energyValue, denominator: portions as Decimal }, 0);
  return energyText(energy, energyUnit);
}

export type RecipeFormErrors = Partial<
  Record<'name' | 'ingredients' | 'weight' | 'portions' | 'cookMinutes', FoodRecipeKey | MessageKey>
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
