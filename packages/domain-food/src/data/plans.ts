// Meal plans adapter (Task 171, PT-232; F-109; C-FO-81 `food_save_plan`, C-FO-82 `food_activate_plan`, C-FO-84 read):
// one command each through `runCommand` (C-PL-01) and the owner's plans with their items under row-level security. The
// caller holds the operation id and passes the same one on a retry, so the server answers the first result and writes
// once (ADR-010). Imports only the backend door and the kernel, no other domain (EN-3).
import { query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { MealPlan, MealPlanError, MealPlanInput, MealPlanItem, MealPlanRef } from '../model/plan.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_plan';
const ACTIVATE: CommandName = 'food_activate_plan';

export interface FoodPlans {
  /** C-FO-84: the owner's own plans, oldest week first. */
  listPlans(input: { accountId: AccountId }): Promise<Result<MealPlan[], ReadError>>;
  /** C-FO-81. */
  savePlan(input: MealPlanInput, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
  /** C-FO-82. */
  activatePlan(input: MealPlanRef, opts: CommandOptions): Promise<Result<MealPlan, CommandError<MealPlanError>>>;
}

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
  async listPlans({ accountId }) {
    const rows = await query<Stored>('food_meal_plans', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .sort((a, b) => a.weekStart.localeCompare(b.weekStart) || a.createdAt.localeCompare(b.createdAt))
        .map(toPlan),
    );
  },
  savePlan: (input, opts) => command(SAVE, { p_plan: input }, opts),
  activatePlan: (input, opts) => command(ACTIVATE, { p_input: input }, opts),
};
