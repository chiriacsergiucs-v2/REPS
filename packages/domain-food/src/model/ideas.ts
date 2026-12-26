// Meal ideas (Task 314, PT-611; PF-056 meal ideas that fit the remaining calories, F-117; contract C-FO-63). The typed
// idea and the typed result of `food_meal_ideas`. The remaining energy is computed in SQL from the day totals in the
// limit's unit and is never recomputed on the device (the day totals rule, BR-003: kcal and kJ are never converted).
// An empty list is a value, `{ kind: 'none' }`, not an error: the screen shows it as such. Out: no ranking, no
// personalisation, no caching on the device. Pure: imports only the kernel (EN-4).
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid, Transport, Unauthenticated } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { CostLevel, EnergyUnit } from './types.ts';

/** One ingredient line of a library recipe: the food's name, the quantity and its measure. */
export type MealIdeaIngredient = { foodName: string; quantity: Decimal; measure: string };

/** A library recipe as an idea (C-FO-62, C-FO-63). Energy per portion is exact decimal text and is never converted. */
export type MealIdea = {
  id: Uuid;
  title: string;
  portions: number;
  energyPerPortion: Decimal;
  energyUnit: EnergyUnit;
  steps: string[];
  ingredients: MealIdeaIngredient[];
  /** Null when the library recipe states none (Task 324). */
  cookMinutes: number | null;
  costLevel: CostLevel | null;
};

/** What the app asks: the day, the day's energy limit and the unit it is in. The remaining energy is the server's. */
export type MealIdeasRequest = {
  journalDate: CivilDate;
  limitEnergy: Decimal;
  energyUnit: EnergyUnit;
  /** Optional filters (Task 326): a recipe with no stated value does not match the filter. */
  maxCookMinutes?: number;
  maxCostLevel?: CostLevel;
};

type MealIdeasBase = {
  journalDate: CivilDate;
  energyUnit: EnergyUnit;
  /** The limit minus the day total in that unit, at least 0, as the database computed it. */
  remaining: Decimal;
  /** Library recipes in the other unit: counted, never converted and never returned as ideas (BR-003). */
  otherUnitRecipes: number;
};
/** At least one idea fits. */
export type MealIdeasFound = MealIdeasBase & { kind: 'ideas'; ideas: [MealIdea, ...MealIdea[]] };
/** Nothing fits (no library rows, or every recipe is above the remaining energy): a value, not an error. */
export type MealIdeasNone = MealIdeasBase & { kind: 'none' };
export type MealIdeasResult = MealIdeasFound | MealIdeasNone;

/** The day already holds entries in the other unit, so the remaining energy cannot be computed without converting. */
export type UnitMismatch = { kind: 'unit_mismatch'; energyUnit: EnergyUnit; otherUnit: EnergyUnit };

export type MealIdeasField = 'journalDate' | 'energyUnit' | 'limitEnergy' | 'maxCookMinutes' | 'maxCostLevel';

/** C-FO-63 errors; a refusal is typed, nothing is clamped (QG-15, ADR-012). */
export type MealIdeasError = Invalid<MealIdeasField> | UnitMismatch | Unauthenticated | Transport;

/** The message key id of each error kind, for the screen task to add the Romanian text through `t()` (QG-07, QG-15). */
export type MealIdeasMessageKey =
  | 'food.ideas.invalid.journalDate'
  | 'food.ideas.invalid.energyUnit'
  | 'food.ideas.invalid.limitEnergy'
  | 'food.ideas.invalid.maxCookMinutes'
  | 'food.ideas.invalid.maxCostLevel'
  | 'food.ideas.unitMismatch'
  | 'food.ideas.unauthenticated'
  | 'food.ideas.transport'
  | 'food.ideas.empty';

const INVALID_KEY: Record<MealIdeasField, MealIdeasMessageKey> = {
  journalDate: 'food.ideas.invalid.journalDate',
  energyUnit: 'food.ideas.invalid.energyUnit',
  limitEnergy: 'food.ideas.invalid.limitEnergy',
  maxCookMinutes: 'food.ideas.invalid.maxCookMinutes',
  maxCostLevel: 'food.ideas.invalid.maxCostLevel',
};

/** The message key id of an error; every kind has one. */
export function mealIdeasMessageKey(error: MealIdeasError): MealIdeasMessageKey {
  switch (error.kind) {
    case 'invalid':
      return INVALID_KEY[error.field];
    case 'unit_mismatch':
      return 'food.ideas.unitMismatch';
    case 'unauthenticated':
      return 'food.ideas.unauthenticated';
    case 'offline':
    case 'unconfirmed':
      return 'food.ideas.transport';
  }
}

/** The message key id the screen shows for a result with no idea. */
export const MEAL_IDEAS_EMPTY_KEY: MealIdeasMessageKey = 'food.ideas.empty';

/** The result as a value: `none` when the list is empty, `ideas` otherwise. */
export function mealIdeasResult(base: MealIdeasBase, ideas: MealIdea[]): MealIdeasResult {
  const [first, ...rest] = ideas;
  return first === undefined ? { ...base, kind: 'none' } : { ...base, kind: 'ideas', ideas: [first, ...rest] };
}
