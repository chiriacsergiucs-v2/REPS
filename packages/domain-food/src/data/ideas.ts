// Meal ideas read (Task 314, PT-611; over Task 313 `food_meal_ideas`, C-FO-63; F-117). Calls the function with the day, the
// day's energy limit and its unit; the database computes the remaining energy from the day totals and returns the ideas
// that fit, so the device recomputes nothing and caches nothing. An empty list is the typed value `none`; a refused or
// failed call is a typed error with a message key id (`mealIdeasMessageKey`). Kept apart from `FoodData`, like the series
// reads; the screen takes it as a prop.
import { callFunction, readError } from '@reps/backend';
import { canonicalDecimal as canonical } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  mealIdeasResult,
  type MealIdea,
  type MealIdeasError,
  type MealIdeasRequest,
  type MealIdeasResult,
} from '../model/ideas.ts';
import type { CostLevel, EnergyUnit } from '../model/types.ts';

export interface MealIdeasReads {
  /** The ideas that fit the rest of the day, fullest first, up to the database's page of 50. */
  getMealIdeas(request: MealIdeasRequest): Promise<Result<MealIdeasResult, MealIdeasError>>;
}

type RawIdea = {
  id: Uuid;
  title: string;
  portions: number;
  energyPerPortion: string;
  energyUnit: EnergyUnit;
  steps: string[] | null;
  ingredients: { foodName: string; quantity: string; measure: string }[] | null;
  cookMinutes?: number | null;
  costLevel?: CostLevel | null;
};
type Body =
  | {
      ok: true;
      value: {
        journalDate: CivilDate;
        energyUnit: EnergyUnit;
        remaining: string;
        ideas: RawIdea[] | null;
        otherUnitRecipes: number;
      };
    }
  | {
      ok: false;
      error: { kind: string; field?: string; code?: string; energyUnit?: EnergyUnit; otherUnit?: EnergyUnit };
    };

const INVALID_FIELDS = ['journalDate', 'energyUnit', 'limitEnergy', 'maxCookMinutes', 'maxCostLevel'] as const;

export function toMealIdea(raw: RawIdea): MealIdea {
  return {
    id: raw.id,
    title: raw.title,
    portions: Number(raw.portions),
    energyPerPortion: canonical(raw.energyPerPortion),
    energyUnit: raw.energyUnit,
    steps: raw.steps ?? [],
    ingredients: (raw.ingredients ?? []).map((i) => ({
      foodName: i.foodName,
      quantity: canonical(i.quantity),
      measure: i.measure,
    })),
    cookMinutes: raw.cookMinutes ?? null,
    costLevel: raw.costLevel ?? null,
  };
}

export const mealIdeasReads: MealIdeasReads = {
  async getMealIdeas(request) {
    const outcome = await callFunction('food_meal_ideas', {
      p_journal_date: request.journalDate,
      p_limit_energy: request.limitEnergy,
      p_energy_unit: request.energyUnit,
      ...(request.maxCookMinutes === undefined ? {} : { p_max_cook_minutes: request.maxCookMinutes }),
      ...(request.maxCostLevel === undefined ? {} : { p_max_cost_level: request.maxCostLevel }),
    });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body;
    if (!body.ok) {
      const { kind, field, energyUnit, otherUnit } = body.error;
      if (kind === 'unit_mismatch' && energyUnit && otherUnit) return err({ kind, energyUnit, otherUnit });
      if (kind === 'invalid') {
        const known = INVALID_FIELDS.find((f) => f === field);
        if (known) return err({ kind: 'invalid', field: known, code: body.error.code ?? 'required' });
      }
      return err({ kind: kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed' });
    }
    const v = body.value;
    return ok(
      mealIdeasResult(
        {
          journalDate: v.journalDate,
          energyUnit: v.energyUnit,
          remaining: canonical(v.remaining),
          otherUnitRecipes: Number(v.otherUnitRecipes),
        },
        (v.ideas ?? []).map(toMealIdea),
      ),
    );
  },
};
