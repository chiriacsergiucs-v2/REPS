// Meal slot adapter (ADR-036; Tasks 202, 231; F-124): the owner's slots through the backend door under row-level
// security, and the one save command `food_save_meal_slots` (C-PL-01). The command also seeds a new owner with the
// first slots; the names live in the database, never here. Imports only the backend door and the kernel (EN-3).
import { pendingKey, query, readError, runCommand, runWithPending, type CommandError, overwrites } from '@reps/backend';
import type { CommonCommandError, Invalid, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CommandOptions, ReadError } from './index.ts';

import type { MealSlot } from '../model/meal-slot.ts';

export type { MealSlot };
export type MealSlotSet = { slots: MealSlot[]; revision: number };
/** A refused label names its 1-based `index`; nothing is cut (QG-15). */
export type MealSlotError =
  | (Invalid<'slots' | 'baseRevision'> & { index?: number; max?: number })
  | StaleRevision<MealSlot[]>
  | CommonCommandError;

export interface FoodMealSlots {
  /** The owner's slots in meal order; empty before the first use. */
  listMealSlots(input: { accountId: AccountId }): Promise<Result<MealSlot[], ReadError>>;
  /**
   * Without `slots`: answers the set, seeding it on first use. With `slots`: replaces the set at `baseRevision`; a
   * slot left out is deleted.
   */
  saveMealSlots(
    input: { slots?: { id?: Uuid; label: string }[]; baseRevision?: number },
    opts: CommandOptions,
  ): Promise<Result<MealSlotSet, CommandError<MealSlotError>>>;
}

export const foodMealSlots: FoodMealSlots = {
  async listMealSlots({ accountId }) {
    const rows = await query<MealSlot>('food_meal_slots', 'id,label,position,revision', { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok([...rows.value].sort((a, b) => a.position - b.position));
  },
  saveMealSlots(input, opts) {
    return runCommand<MealSlotSet, MealSlotError>(
      'food_save_meal_slots',
      { p_input: input },
      { ...opts, overwrites: overwrites('meal_slots') },
    );
  },
};

/** The owner's slots, seeded by the save command on the first use; one held operation id for that seed (ADR-010). */
export async function readOrSeedMealSlots(
  mealSlots: FoodMealSlots,
  accountId: AccountId,
): Promise<Result<MealSlot[], ReadError | CommandError<MealSlotError>>> {
  const listed = await mealSlots.listMealSlots({ accountId });
  if (!listed.ok || listed.value.length > 0) return listed;
  const seeded = await runWithPending(
    pendingKey(accountId, 'food_save_meal_slots', accountId, 'seed'),
    {},
    (operationId) => mealSlots.saveMealSlots({}, { operationId, accountId }),
  );
  return seeded.ok ? ok(seeded.value.slots) : seeded;
}
