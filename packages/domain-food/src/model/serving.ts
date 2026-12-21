// Serving model (Task 194, PT-255; PF-113, F-030; contract C-FO-64, Task 193). A serving is a named amount in grams of
// one personal food ("1 cană = 90 g"). The energy of a serving is the food's energy per 100 g over 100 times the grams,
// the same exact decimal result as typing those grams (AC 1; `personalFoodPortion`). A serving is mass only: a food per
// 100 mL has no serving here and nothing is converted from volume to weight (the task's Out, BR-004). The grams must be
// above 0 and the name is required; nothing is repaired or clamped (QG-15, ADR-012). The server (`food_save_serving`)
// checks the name and the grams the same way but not the basis: `mass_only` is enforced here only, and the server
// accepts grams for a per 100 mL food (debt on Task 194; needs a forward migration). Pure: imports only the kernel and the food model (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid } from '@reps/shared/errors';
import { err, ok, type Result } from '@reps/shared/result';
import { compareDecimals } from './energy.ts';
import { personalFoodPortion, type PersonalFoodBasis, type PersonalFoodPortion } from './personal-food.ts';
import type { EnergyUnit } from './types.ts';
import { readDecimal } from './validate.ts';

/** The fields a serving check names. */
export type ServingField = 'name' | 'grams' | 'basis';

/** Why a field is refused: a missing name, grams that are not above 0, or a food that is not per 100 g. */
export type ServingCode = 'required' | 'positive' | 'mass_only';

/** The message key ids of the serving controls, one per field and code. The texts are in Romanian, through `t()`. */
export type ServingMessageKey =
  'food.serving.name.required' | 'food.serving.grams.positive' | 'food.serving.basis.mass_only';

/** A refusal: the field and the code, plus the id of the message the screen shows (QG-07, QG-15). */
export type ServingProblem = Invalid<ServingField> & { code: ServingCode; messageKey: ServingMessageKey };

/** The values as typed ("90" or "37,5"). */
export type ServingDraft = { name: string; grams: string };

/** A checked serving, ready for `saveServing` (C-FO-64). */
export type ServingValues = { name: string; grams: Decimal };

const ZERO = '0' as Decimal;

const problem = (field: ServingField, code: ServingCode, messageKey: ServingMessageKey): ServingProblem => ({
  kind: 'invalid',
  field,
  code,
  messageKey,
});

/** C-FO-64 input check: every failing rule is returned; the name is trimmed and the grams must be above 0 (AC 3). */
export function validateServing(draft: ServingDraft): Result<ServingValues, ServingProblem[]> {
  const problems: ServingProblem[] = [];
  const name = draft.name.trim();
  if (name === '') problems.push(problem('name', 'required', 'food.serving.name.required'));
  const grams = readDecimal(draft.grams);
  if (grams === null || compareDecimals(grams, ZERO) <= 0)
    problems.push(problem('grams', 'positive', 'food.serving.grams.positive'));
  if (problems.length > 0 || grams === null) return err(problems);
  return ok({ name, grams });
}

/**
 * The energy of one serving of a personal food, unrounded, in the food's own unit (BR-003). It equals
 * `personalFoodPortion` for the same grams (AC 1). A food per 100 mL is refused with `mass_only`; a serving of 0 g or
 * less is refused with `positive`.
 */
export function servingPortion(
  food: { basis: PersonalFoodBasis | null; energyUnit: EnergyUnit; energyValue: Decimal },
  serving: { grams: Decimal },
): Result<PersonalFoodPortion, ServingProblem> {
  if (food.basis !== 'per_100_g') return err(problem('basis', 'mass_only', 'food.serving.basis.mass_only'));
  const portion = personalFoodPortion(food, serving.grams);
  if (!portion.ok) return err(problem('grams', 'positive', 'food.serving.grams.positive'));
  return portion;
}
