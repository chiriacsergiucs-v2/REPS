// Meal plans adapter (Task 171, PT-232; F-109; C-FO-81 `food_save_plan`, C-FO-82 `food_activate_plan`, C-FO-84 read;
// Task 175, F-113: C-FO-86 `food_swap_plan_item`, C-FO-87 `food_lock_plan_item`, C-FO-88 `food_plan_swap_candidates`;
// Question 859: C-FO-89 `food_unlock_plan_item`; starter plan templates: `food_apply_plan_template`, Task 451):
// one command each through `runCommand` (C-PL-01) and the owner's plans with their items under row-level security. The
// caller holds the operation id and passes the same one on a retry, so the server answers the first result and writes
// once (ADR-010). Imports only the backend door and the kernel, no other domain (EN-3).
import {
  callFunction,
  query,
  readError,
  retryCommand,
  runCommand,
  type CommandError,
  type CommandName,
} from '@reps/backend';
import type { EnergyUnit, FoodEntry } from '../model/types.ts';
import type { Weekday } from '../model/targets.ts';
import type { IanaZone } from '@reps/shared/time';
import { draftToPlanInput, type DraftChoices, type DraftPlan, type DraftSaveError } from '../model/plan-generator.ts';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type {
  MealPlan,
  MealPlanError,
  MealPlanInput,
  MealPlanItem,
  MealPlanItemRef,
  MealPlanRef,
} from '../model/plan.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_plan';
const ACTIVATE: CommandName = 'food_activate_plan';
const SWAP: CommandName = 'food_swap_plan_item';
const LOCK: CommandName = 'food_lock_plan_item';
const UNLOCK: CommandName = 'food_unlock_plan_item';
const APPLY: CommandName = 'food_apply_plan_template';

/** One of the owner's recipes that can replace an item's recipe. */
export type SwapCandidate = { id: Uuid; name: string };

export interface FoodPlans {
  /** C-FO-84: the owner's own plans, oldest week first. */
  listPlans(input: { accountId: AccountId; weekStart?: string }): Promise<Result<MealPlan[], ReadError>>;
  /** C-FO-81. */
  savePlan(input: MealPlanInput, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-95: the energy of each item of the owner's plans, from the SQL view (ADR-052). */
  listItemEnergy(input: { accountId: AccountId; planId: Uuid }): Promise<Result<PlanItemEnergy[], ReadError>>;
  /** C-FO-96: every plan of the caller, for good; also after a consent withdrawal (ADR-049). */
  deletePlans(opts: CommandOptions): Promise<Result<{ removed: number }, CommandError<MealPlanError>>>;
  /** C-FO-82. */
  activatePlan(input: MealPlanRef, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-86: only the item's recipe changes. */
  swapItem(
    input: MealPlanItemRef & { recipeId: Uuid },
    opts: CommandOptions,
  ): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-87. */
  lockItem(input: MealPlanItemRef, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-89. */
  unlockItem(input: MealPlanItemRef, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-88: the owner's other recipes; a locked item answers `locked`. */
  listSwapCandidates(input: {
    planId: Uuid;
    itemId: Uuid;
  }): Promise<Result<SwapCandidate[], ReadError | { kind: 'locked' } | { kind: 'not_found' }>>;
}

/** Null energy: the food was deleted or the recipe has no values. Never zero. */
export type PlanItemEnergy = { itemId: Uuid; energyValue: Decimal | null; energyUnit: EnergyUnit | null };

type StoredItem = Omit<MealPlanItem, 'portion'> & { portion: string; position?: number };
type Stored = Omit<MealPlan, 'items'> & { items: StoredItem[] };

const COLUMNS =
  'id,clientId:client_id,weekStart:week_start,status,source,plannedSlots:planned_slots,createdAt:created_at,updatedAt:updated_at,revision,items:food_meal_plan_items(id,locked,position,weekday,mealSlotId:meal_slot_id,recipeId:recipe_id,foodId:food_id,portion:portion::text)';

/** Items in their saved order (a command answers them in it, without a position), portions canonical. */
const toPlan = (row: Stored): MealPlan =>
  ({
    ...row,
    items: [...row.items]
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
      .map(({ id, locked, weekday, mealSlotId, recipeId, foodId, portion }) => ({
        id,
        locked,
        weekday,
        mealSlotId,
        recipeId,
        foodId,
        portion: canonical(portion) as Decimal,
      })),
    revision: Number(row.revision),
  }) as MealPlan;

async function command(
  name: CommandName,
  args: Record<string, unknown>,
  opts: CommandOptions,
): Promise<Result<MealPlan, CommandError<MealPlanError>>> {
  const done = await runCommand<MealPlan, MealPlanError>(name, args, opts);
  if (done.ok) return ok(toPlan(done.value as unknown as Stored));
  // The plan a stale revision answers is read like any other.
  const { error } = done;
  return error.kind === 'stale_revision' && 'current' in error
    ? err({ ...error, current: toPlan(error.current as unknown as Stored) })
    : done;
}

export const foodPlans: FoodPlans = {
  async listPlans({ accountId, weekStart }) {
    const rows = await query<Stored>('food_meal_plans', COLUMNS, {
      client_id: accountId,
      ...(weekStart === undefined ? {} : { week_start: weekStart }),
    });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart) || a.createdAt.localeCompare(b.createdAt))
        .map(toPlan),
    );
  },
  async listItemEnergy({ accountId, planId }) {
    type Row = Omit<PlanItemEnergy, 'energyValue'> & { energyValue: string | null };
    const rows = await query<Row>(
      'food_plan_item_energy',
      'itemId:item_id,energyValue:energy_value::text,energyUnit:energy_unit',
      { client_id: accountId, plan_id: planId },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.map((row) => ({ ...row, energyValue: canonical(row.energyValue) as Decimal | null })));
  },
  // Never stored for the next launch: a late resend would delete plans made since (QG-15).
  deletePlans: (opts) =>
    retryCommand<{ removed: number }, MealPlanError>('food_delete_meal_plans', {}, opts.operationId),
  savePlan: (input, opts) => command(SAVE, { p_plan: input }, opts),
  activatePlan: (input, opts) => command(ACTIVATE, { p_input: input }, opts),
  swapItem: (input, opts) => command(SWAP, { p_input: input }, opts),
  lockItem: (input, opts) => command(LOCK, { p_input: input }, opts),
  unlockItem: (input, opts) => command(UNLOCK, { p_input: input }, opts),
  async listSwapCandidates({ planId, itemId }) {
    const outcome = await callFunction('food_plan_swap_candidates', { p_plan_id: planId, p_item_id: itemId });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as
      { ok: true; value: { recipes: SwapCandidate[] } } | { ok: false; error: { kind: string } };
    if (body.ok) return ok(body.value.recipes.map(({ id, name }) => ({ id, name })));
    const { kind } = body.error;
    return err({ kind: kind === 'locked' || kind === 'not_found' ? kind : 'unconfirmed' });
  },
};

export interface FoodPlanDiary {
  /**
   * C-FO-85 (Task 323): one diary entry per planned meal of that weekday, only on this call. The same operation id
   * writes them once. A refusal about one meal carries its 1-based `line` and writes nothing.
   */
  addDay(
    input: { planId: Uuid; weekday: Weekday; entryZone: IanaZone },
    opts: CommandOptions,
  ): Promise<Result<{ entries: FoodEntry[] }, CommandError<MealPlanError>>>;
}

/** Kept apart from `FoodPlans`: only the plan review adds a day, and the plan fakes stay as they are. */
export const foodPlanDiary: FoodPlanDiary = {
  addDay: (input, opts) =>
    runCommand<{ entries: FoodEntry[] }, MealPlanError>('food_add_plan_day_to_diary', { p_input: input }, opts),
};

/**
 * Task 317: saves a generated draft as a new draft plan (C-FO-81). A draft that cannot be stored sends nothing; a week
 * that already has a plan answers `stale_revision` with it (ADR-048).
 */
export async function saveGeneratedDraft(
  draft: DraftPlan,
  choices: DraftChoices,
  opts: CommandOptions,
): Promise<Result<MealPlan, CommandError<MealPlanError> | DraftSaveError>> {
  const input = draftToPlanInput(draft, choices);
  return input.ok ? foodPlans.savePlan(input.value, opts) : input;
}

/** A starter meal plan: shared, read-only reference data. `meals` is how many meal slots applying it needs. */
export type PlanTemplate = { id: Uuid; name: string; goal: string; meals: number };

export interface FoodPlanTemplates {
  /** The starter plans, by goal and then by meal count. */
  listPlanTemplates(): Promise<Result<PlanTemplate[], ReadError>>;
  /**
   * `food_apply_plan_template`: a new draft plan of the week (a Monday). A week that already has a plan answers
   * `stale_revision` with it and changes nothing (ADR-048); `targetKcal` scales the portions to that daily energy; `replaceRevision` replaces the week's own plan at that revision; a missing meal slot answers `invalid` (`mealSlots`).
   */
  applyPlanTemplate(
    input: {
      templateId: Uuid;
      weekStart: string;
      entryZone: IanaZone;
      targetKcal?: Decimal;
      replaceRevision?: number;
    },
    opts: CommandOptions,
  ): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
}

/** Kept apart from `FoodPlans`, so the plan fakes stay as they are. */
export const foodPlanTemplates: FoodPlanTemplates = {
  async listPlanTemplates() {
    type Row = Omit<PlanTemplate, 'meals'> & { body: { items: { meal: number }[] } };
    const rows = await query<Row>('food_plan_templates', 'id,name,goal,body');
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .map(({ id, name, goal, body }) => ({ id, name, goal, meals: Math.max(...body.items.map((i) => i.meal)) }))
        .sort((a, b) => a.goal.localeCompare(b.goal) || a.meals - b.meals),
    );
  },
  applyPlanTemplate: (input, opts) => command(APPLY, { p_input: input }, opts),
};
