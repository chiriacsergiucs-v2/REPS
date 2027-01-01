// Day checklist adapter (Task 447; C-FO-112 `food_add_plan_day_item`, C-FO-113 `food_set_plan_day_item_state`): one
// command each through `runCommand`, so a retry with the same operation id writes once (ADR-010); the read is the
// owner's rows under row-level security. Online only.
import {
  overwrites,
  query,
  readError,
  runCommand,
  type CommandError,
  type CommandName,
  type ReadError,
} from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  orderPlanDayItems,
  type PlanDayError,
  type PlanDayItem,
  type PlanDayItemRef,
  type PlanDayLabelChange,
  type PlanDayNewItem,
  type PlanDayStateChange,
} from '../model/plan-day.ts';
import type { CommandOptions } from './index.ts';

export interface FoodPlanDays {
  listDay(input: { accountId: AccountId; date: CivilDate }): Promise<Result<PlanDayItem[], ReadError>>;
  addItem(input: PlanDayNewItem, opts: CommandOptions): Promise<Result<PlanDayItem, CommandError<PlanDayError>>>;
  setState(input: PlanDayStateChange, opts: CommandOptions): Promise<Result<PlanDayItem, CommandError<PlanDayError>>>;
  /** Hand-added items only: a planned meal follows its plan. */
  updateItem(input: PlanDayLabelChange, opts: CommandOptions): Promise<Result<PlanDayItem, CommandError<PlanDayError>>>;
  deleteItem(input: PlanDayItemRef, opts: CommandOptions): Promise<Result<{ id: string }, CommandError<PlanDayError>>>;
}

const ADD: CommandName = 'food_add_plan_day_item';
const SET_STATE: CommandName = 'food_set_plan_day_item_state';
const UPDATE: CommandName = 'food_update_plan_day_item';
const DELETE: CommandName = 'food_delete_plan_day_item';
const COLUMNS =
  'date:day,items:food_plan_day_items(id,position,kind,label,state,planId:plan_id,mealSlotId:meal_slot_id,revision)';

type Stored = { date: CivilDate; items: Omit<PlanDayItem, 'date'>[] };

export const foodPlanDays: FoodPlanDays = {
  async listDay({ accountId, date }) {
    const rows = await query<Stored>('food_plan_days', COLUMNS, { client_id: accountId, day: date });
    if (!rows.ok) return err(readError(rows.error));
    return ok(orderPlanDayItems(rows.value.flatMap((row) => row.items.map((item) => ({ ...item, date: row.date })))));
  },
  addItem(input, opts) {
    return runCommand<PlanDayItem, PlanDayError>(ADD, { p_input: input }, opts);
  },
  setState(input, opts) {
    return runCommand<PlanDayItem, PlanDayError>(
      SET_STATE,
      { p_input: input },
      { ...opts, overwrites: overwrites('food_plan_day_item', input.itemId) },
    );
  },
  updateItem(input, opts) {
    return runCommand<PlanDayItem, PlanDayError>(
      UPDATE,
      { p_input: input },
      { ...opts, overwrites: overwrites('food_plan_day_item_label', input.itemId) },
    );
  },
  deleteItem(input, opts) {
    return runCommand<{ id: string }, PlanDayError>(
      DELETE,
      { p_input: input },
      { ...opts, overwrites: overwrites('food_plan_day_item', input.itemId) },
    );
  },
};
