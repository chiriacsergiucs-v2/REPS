// Routine item adapter (Task 197, PT-258; PF-114): create or replace one routine item through `food_save_routine_item`
// (C-FO-52) with `runCommand` (C-PL-01); reads are `foodSuggestions.getRoutineSources`. The caller holds the operation id
// and passes the same one on a retry (ADR-010). Imports only the backend door and the kernel (EN-3).
import { runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { RoutineItem } from '../model/suggestions.ts';
import type { Weekday } from '../model/targets.ts';
import type { Basis, EnergyUnit, PreparationState } from '../model/types.ts';
import { canonical, type CommandOptions } from './index.ts';

const SAVE: CommandName = 'food_save_routine_item';

/** The editable fields of an item; the unit, basis and portion are stated by the owner, nothing is preselected (D-301). */
export type RoutineItemInput = {
  itemId?: Uuid;
  baseRevision?: number;
  foodName?: string;
  labelEnergyValue: string;
  energyUnit: EnergyUnit;
  basis: Basis;
  preparationState: PreparationState;
  portionQuantity: string;
  weekdays: Weekday[];
  active: boolean;
};
export type RoutineItemError =
  | Invalid<'foodName' | 'labelEnergyValue' | 'energyUnit' | 'basis' | 'portionQuantity' | 'weekdays' | 'baseRevision'>
  | NotFound
  | StaleRevision<RoutineItem>;

export interface FoodRoutineItems {
  /** C-FO-52: without `itemId` an item is created; with it the caller's item is replaced whole and `baseRevision` is required. */
  saveRoutineItem(
    input: RoutineItemInput,
    opts: CommandOptions,
  ): Promise<Result<RoutineItem & { revision: number }, CommandError<RoutineItemError>>>;
}

type Raw = Omit<RoutineItem, 'labelEnergyValue' | 'portionQuantity' | 'weekdays'> & {
  labelEnergyValue: string;
  portionQuantity: string;
  weekdays: number[];
  revision: number;
};

const toItem = (raw: Raw): RoutineItem & { revision: number } => ({
  id: raw.id,
  foodName: raw.foodName,
  energyUnit: raw.energyUnit,
  basis: raw.basis,
  preparationState: raw.preparationState,
  active: raw.active,
  labelEnergyValue: canonical(raw.labelEnergyValue) as Decimal,
  portionQuantity: canonical(raw.portionQuantity) as Decimal,
  weekdays: raw.weekdays.map(Number) as Weekday[],
  revision: Number(raw.revision),
});

export const foodRoutineItems: FoodRoutineItems = {
  async saveRoutineItem(input, opts) {
    const done = await runCommand<Raw, RoutineItemError>(SAVE, { p_item: input }, opts);
    if (done.ok) return ok(toItem(done.value));
    const error = done.error as RoutineItemError;
    // The stale value carries the current item in the same form as a saved one.
    return error.kind === 'stale_revision'
      ? err({ ...error, current: toItem(error.current as Raw) } as typeof done.error)
      : done;
  },
};
