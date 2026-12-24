// Recipe model (Task 143, PT-204; PF-004 custom foods and recipes, F-099; contract C-FO-65). A recipe is the client's own
// personal foods with their grams, and the weight of the cooked batch. The batch totals are the exact unrounded sum of
// the ingredient values; the values of a weight of cooked food are that total times the weight over the cooked batch
// weight, kept as a quotient so nothing is rounded before the one display rounding (BR-006, BR-012). Mass and volume are
// never crossed (BR-004): a food per 100 mL has no grams here. kJ and kcal are never summed or converted (BR-003). A
// macro that one ingredient lacks is absent from the total, never 0 (BR-008). Nothing is clamped (QG-15, ADR-012). Out:
// portions count and per-portion values (PF-067), steps, instructions, URL. Pure: imports only the kernel and the food
// model (EN-4).
import { addDecimals, compareDecimals, divideRounded, multiplyDecimals, type Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { FACTOR } from './energy.ts';
import type { PersonalFoodValues } from './personal-food.ts';
import { readDecimal } from './validate.ts';

/** The values of an ingredient's personal food that a recipe reads. */
export type RecipeFood = Pick<
  PersonalFoodValues,
  'basis' | 'energyUnit' | 'energyValue' | 'proteinPerBasis' | 'fatPerBasis' | 'carbohydratePerBasis'
>;

/** One ingredient: a food and how many grams of it go into the batch. */
export type RecipeLine = { food: RecipeFood; grams: Decimal };

/** The fields a recipe check names; the first four are the server's names (C-FO-65). */
export type RecipeField =
  'name' | 'batchWeightGrams' | 'ingredients' | 'grams' | 'basis' | 'energyUnit' | 'portionGrams';

/** A refusal: the field, the code and, for an ingredient, its 1-based position. */
export type RecipeProblem = Invalid<RecipeField> & {
  code: 'required' | 'positive' | 'mass_only' | 'mismatch';
  line?: number;
};

/** The unrounded values of the whole batch, in the foods' own energy unit; macros in grams. */
export type RecipeTotals = {
  energyUnit: RecipeFood['energyUnit'];
  energyValue: Decimal;
  protein?: Decimal;
  fat?: Decimal;
  carbohydrate?: Decimal;
};

/** An exact quotient: a third of a batch has no finite decimal, so it is divided only when it is displayed. */
export type RecipeAmount = { numerator: Decimal; denominator: Decimal };

export type RecipePortion = {
  energyUnit: RecipeFood['energyUnit'];
  energyValue: RecipeAmount;
  protein?: RecipeAmount;
  fat?: RecipeAmount;
  carbohydrate?: RecipeAmount;
};

/** The values as typed. */
export type RecipeDraft = {
  name: string;
  batchWeightGrams: string;
  ingredients: ReadonlyArray<{ foodId: Uuid; grams: string }>;
};

/** A checked recipe, ready for `saveRecipe` (C-FO-65). */
export type RecipeValues = {
  name: string;
  batchWeightGrams: Decimal;
  ingredients: { foodId: Uuid; grams: Decimal }[];
};

const ZERO = '0' as Decimal;

const MACROS = [
  ['protein', 'proteinPerBasis'],
  ['fat', 'fatPerBasis'],
  ['carbohydrate', 'carbohydratePerBasis'],
] as const;

const problem = (field: RecipeField, code: RecipeProblem['code'], line?: number): RecipeProblem => ({
  kind: 'invalid',
  field,
  code,
  ...(line === undefined ? {} : { line }),
});

const positive = (value: Decimal | null): value is Decimal => value !== null && compareDecimals(value, ZERO) > 0;

/** The one rounding of a quotient, half away from zero, at the places it is displayed with (BR-006). */
export function roundOnce(amount: RecipeAmount, places: number): Decimal {
  return divideRounded(amount.numerator, amount.denominator, places);
}

/** The batch totals. The first refused ingredient is returned; an empty list is refused. */
export function recipeTotals(lines: ReadonlyArray<RecipeLine>): Result<RecipeTotals, RecipeProblem> {
  const first = lines[0];
  if (!first) return err(problem('ingredients', 'required'));
  const { energyUnit } = first.food;
  for (const [index, { food, grams }] of lines.entries()) {
    if (food.basis !== 'per_100_g') return err(problem('basis', 'mass_only', index + 1));
    if (food.energyUnit !== energyUnit) return err(problem('energyUnit', 'mismatch', index + 1));
    if (!positive(grams)) return err(problem('grams', 'positive', index + 1));
  }
  const sum = (values: ReadonlyArray<readonly [Decimal, Decimal]>): Decimal =>
    values.reduce(
      (total, [perBasis, grams]) =>
        addDecimals(total, multiplyDecimals(multiplyDecimals(perBasis, grams), FACTOR.per_100_g)),
      ZERO,
    );
  const totals: RecipeTotals = {
    energyUnit,
    energyValue: sum(lines.map(({ food, grams }) => [food.energyValue, grams])),
  };
  for (const [total, field] of MACROS) {
    const known = lines.flatMap(({ food, grams }) => {
      const value = food[field];
      return value === undefined ? [] : [[value, grams] as const];
    });
    if (known.length === lines.length) totals[total] = sum(known);
  }
  return ok(totals);
}

/** The values of `portionGrams` of cooked food: the total times the portion over the cooked batch weight. */
export function recipePortion(
  totals: RecipeTotals,
  batchWeightGrams: Decimal | null,
  portionGrams: Decimal | null,
): Result<RecipePortion, RecipeProblem> {
  if (!positive(batchWeightGrams)) return err(problem('batchWeightGrams', 'positive'));
  if (!positive(portionGrams)) return err(problem('portionGrams', 'positive'));
  const part = (total: Decimal): RecipeAmount => ({
    numerator: multiplyDecimals(total, portionGrams),
    denominator: batchWeightGrams,
  });
  const portion: RecipePortion = { energyUnit: totals.energyUnit, energyValue: part(totals.energyValue) };
  for (const [key] of MACROS) {
    const total = totals[key];
    if (total !== undefined) portion[key] = part(total);
  }
  return ok(portion);
}

/** C-FO-65 input check: every failing rule is returned, with the field names and codes of the server. */
export function validateRecipe(draft: RecipeDraft): Result<RecipeValues, RecipeProblem[]> {
  const problems: RecipeProblem[] = [];
  const name = draft.name.trim();
  if (name === '') problems.push(problem('name', 'required'));
  const batchWeightGrams = readDecimal(draft.batchWeightGrams);
  if (!positive(batchWeightGrams)) problems.push(problem('batchWeightGrams', 'positive'));
  if (draft.ingredients.length === 0) problems.push(problem('ingredients', 'required'));
  const ingredients: RecipeValues['ingredients'] = [];
  for (const [index, { foodId, grams }] of draft.ingredients.entries()) {
    const value = readDecimal(grams);
    if (positive(value)) ingredients.push({ foodId, grams: value });
    else problems.push(problem('grams', 'positive', index + 1));
  }
  if (problems.length > 0 || !positive(batchWeightGrams)) return err(problems);
  return ok({ name, batchWeightGrams, ingredients });
}
