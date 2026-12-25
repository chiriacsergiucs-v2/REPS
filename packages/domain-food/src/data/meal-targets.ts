// Meal target adapter (Task 209, PT-407; F-106): the owner's targets through the backend door under row-level security
// (`food_meal_targets`, no trainer read) and the save command `food_set_meal_target` (C-FO-69, C-PL-01). The caller
// holds the operation id and passes the same one on a retry (ADR-010). Imports only the backend door and the kernel.
import {
  query,
  readError,
  runCommand,
  type CommandError,
  type CommandName,
  type ReadError,
  overwrites,
} from '@reps/backend';
import { canonicalDecimal, type Decimal } from '@reps/shared/decimal';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { MealTarget, MealTargetError, MealTargetInput } from '../model/meal-targets.ts';
import type { CommandOptions } from './index.ts';

const SET: CommandName = 'food_set_meal_target';
/** Decimals cross as text, never a binary float (D-408). */
const COLUMNS =
  'id,clientId:client_id,mealSlotId:meal_slot_id,energyKcal:energy_kcal::text,proteinG:protein_g::text,fatG:fat_g::text,carbohydrateG:carbohydrate_g::text,effectiveFrom:effective_from,revision';

export interface FoodMealTargets {
  /** C-FO-69: saves one target; a repeat of the operation id returns the stored result. */
  setMealTarget(
    input: MealTargetInput,
    opts: CommandOptions,
  ): Promise<Result<MealTarget, CommandError<MealTargetError>>>;
  /** C-FO-70: the owner's targets, latest start first and on the same start the one saved last first. */
  getMealTargets(input: { accountId: AccountId }): Promise<Result<MealTarget[], ReadError>>;
}

const amount = (value: string | null): Decimal | null => (value === null ? null : canonicalDecimal(value as Decimal));
const toTarget = (target: MealTarget): MealTarget => ({
  ...target,
  energyKcal: canonicalDecimal(target.energyKcal),
  proteinG: amount(target.proteinG),
  fatG: amount(target.fatG),
  carbohydrateG: amount(target.carbohydrateG),
});

export const foodMealTargets: FoodMealTargets = {
  async setMealTarget(input, opts) {
    const done = await runCommand<MealTarget, MealTargetError>(
      SET,
      { p_input: input },
      { ...opts, overwrites: overwrites('meal_target', input.mealSlotId, input.effectiveFrom) },
    );
    return done.ok ? ok(toTarget(done.value)) : done;
  },
  async getMealTargets({ accountId }) {
    const rows = await query<MealTarget>('food_meal_targets', COLUMNS, { client_id: accountId }, undefined, {
      column: 'created_at',
      ascending: false,
    });
    if (!rows.ok) return err(readError(rows.error));
    // A stable sort keeps the saved order within one start date.
    return ok(rows.value.map(toTarget).sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)));
  },
};
