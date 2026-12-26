// Weekly meal plan model (Task 171, PT-232; F-109 User-built weekly meal plan with drafts; ADR-034 decision 2; contracts
// C-FO-81, C-FO-82). A week is Monday to Sunday by civil dates (ADR-013), so no zone and no DST moves a day. A draft and
// an active plan are distinct types. Pure: imports only the kernel and the food model (EN-4); coaching is not imported.
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { weekdayOf, type Weekday } from './targets.ts';

/** `trainer` is stored by the database and has no write path yet. */
export type MealPlanSource = 'self' | 'generator' | 'trainer';

/** A stored item. The slot is null once it is deleted; exactly one of the recipe and the food is set. */
export type MealPlanItem = {
  /** Names the item for a swap, a lock or an unlock; a save writes new items in place of the unlocked ones. */
  id: Uuid;
  /** A locked item is not swapped, and a save keeps it as it is, sent or not. */
  locked: boolean;
  weekday: Weekday;
  mealSlotId: Uuid | null;
  recipeId: Uuid | null;
  foodId: Uuid | null;
  /** Grams of cooked food for a recipe; grams or millilitres of the basis for a food. */
  portion: Decimal;
};

/** A weekday and a slot the plan covers. */
export type PlannedSlot = { weekday: Weekday; mealSlotId: Uuid };

type MealPlanBase = {
  id: Uuid;
  clientId: AccountId;
  /** The Monday of the week. */
  weekStart: CivilDate;
  source: MealPlanSource;
  /** Null: every slot of every day is planned. Otherwise only these pairs are; a deleted slot's pair names no slot. */
  plannedSlots: PlannedSlot[] | null;
  items: MealPlanItem[];
  createdAt: string;
  updatedAt: string | null;
  revision: number;
};

export type DraftMealPlan = MealPlanBase & { status: 'draft' };
export type ActiveMealPlan = MealPlanBase & { status: 'active' };
export type MealPlan = DraftMealPlan | ActiveMealPlan;

/** A draft never counts as active. */
export const isActiveMealPlan = (plan: MealPlan): plan is ActiveMealPlan => plan.status === 'active';

/** Whether the plan covers this slot on this weekday (1 = Monday). */
export const isPlannedSlot = (plan: Pick<MealPlan, 'plannedSlots'>, weekday: Weekday, mealSlotId: Uuid): boolean =>
  plan.plannedSlots === null ||
  plan.plannedSlots.some((pair) => pair.weekday === weekday && pair.mealSlotId === mealSlotId);

/** The date of a weekday (1 = Monday) of the week that starts on `weekStart`. */
export const planDate = (weekStart: CivilDate, weekday: Weekday): CivilDate => addDays(weekStart, weekday - 1);

/** The seven dates of a plan week, Monday first. A start that is not a Monday is refused, never moved. */
export function planDates(weekStart: CivilDate): Result<CivilDate[], Invalid<'weekStart'>> {
  if (weekdayOf(weekStart) !== 1) return err({ kind: 'invalid', field: 'weekStart', code: 'not_monday' });
  return ok(([1, 2, 3, 4, 5, 6, 7] as const).map((weekday) => planDate(weekStart, weekday)));
}

/** An item as `saveMealPlan` takes it: a slot and exactly one reference. */
export type MealPlanItemInput = { weekday: Weekday; mealSlotId: Uuid; portion: Decimal } & (
  { recipeId: Uuid; foodId?: undefined } | { foodId: Uuid; recipeId?: undefined }
);

/**
 * C-FO-81 input: a create makes a draft; a replace names the plan and the revision seen. A replace keeps the planned
 * slots when the field is left out; `null` plans every slot.
 */
export type MealPlanInput = {
  weekStart: CivilDate;
  items: MealPlanItemInput[];
  plannedSlots?: PlannedSlot[] | null;
} & (
  | { planId?: undefined; baseRevision?: undefined; source?: 'self' | 'generator' }
  | { planId: Uuid; baseRevision: number; source?: undefined }
);

/** C-FO-82 input. */
export type MealPlanRef = { planId: Uuid; baseRevision: number };

/** C-FO-86, C-FO-87 and C-FO-89 input: one item of a plan at the revision seen. */
export type MealPlanItemRef = MealPlanRef & { itemId: Uuid };

/** The typed errors of a failed save, activation, swap, lock or unlock; an item refusal also carries its 1-based `line`. */
export type MealPlanError =
  | (Invalid<
      | 'weekStart'
      | 'source'
      | 'items'
      | 'weekday'
      | 'mealSlotId'
      | 'reference'
      | 'plannedSlots'
      | 'portion'
      | 'planId'
      | 'baseRevision'
      | 'operationId'
      | 'itemId'
      | 'recipeId'
    > & { line?: number })
  | { kind: 'locked' }
  | (NotFound & { line?: number })
  | StaleRevision<MealPlan>
  | CommonCommandError;

/** The plan of the week that starts on `weekStart`: the active one, else the newest. */
export function weekPlan(plans: ReadonlyArray<MealPlan>, weekStart: string): MealPlan | null {
  const week = plans.filter((plan) => plan.weekStart === weekStart);
  return week.find((plan) => plan.status === 'active') ?? week.at(-1) ?? null;
}
