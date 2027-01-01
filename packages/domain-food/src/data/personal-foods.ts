// Personal foods adapter (Task 141, PT-202; PF-004, F-099; contract C-FO-60): save (create, or replace whole with
// `foodId` and `baseRevision`) through `runCommand` (C-PL-01) and the list of the owner's foods read under row-level
// security. The caller holds the operation id and passes the same one on a retry, so the server answers the first
// result and writes once (ADR-010); this file never makes a new id. Kept apart from `FoodData`, like the saved meals.
// Imports only the backend door and the kernel, no other domain (EN-3).
import { query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import type { PersonalFoodBasis, PersonalFoodField, PersonalFoodValues } from '../model/personal-food.ts';
import type { EnergyUnit } from '../model/types.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_personal_food';
const DELETE: CommandName = 'food_delete_personal_food';

/** The PersonalFood value of C-FO-60: decimals canonical, a macro that was not entered is absent, never 0 (BR-008). */
export type PersonalFood = {
  id: Uuid;
  clientId: AccountId;
  name: string;
  basis: PersonalFoodBasis;
  energyUnit: EnergyUnit;
  energyValue: Decimal;
  proteinPerBasis?: Decimal;
  fatPerBasis?: Decimal;
  carbohydratePerBasis?: Decimal;
  code?: string;
  entryDate: CivilDate;
  createdAt: string;
  updatedAt: string | null;
  revision: number;
};

/** C-FO-60 input: create without `foodId`; replace whole with `foodId` and `baseRevision`. `entryZone` is for a create. */
export type PersonalFoodInput = PersonalFoodValues & { foodId?: Uuid; baseRevision?: number; entryZone?: IanaZone };

/** C-FO-60 errors: a refusal names the field, a missing food is `not_found`, a stale base carries the current food. */
export type PersonalFoodError =
  | Invalid<PersonalFoodField | 'baseRevision' | 'entryZone' | 'foodId'>
  | NotFound
  | StaleRevision<PersonalFood>
  | CommonCommandError;

export interface FoodPersonalFoods {
  /** The owner's own foods, oldest first (row-level security decides; a trainer's grant reads never belong here). */
  listPersonalFoods(input: { accountId: AccountId }): Promise<Result<PersonalFood[], ReadError>>;
  /** C-FO-60. */
  savePersonalFood(
    input: PersonalFoodInput,
    opts: CommandOptions,
  ): Promise<Result<PersonalFood, CommandError<PersonalFoodError>>>;
  /** Soft delete; a food a recipe or a meal plan names is `invalid` with code `in_use`. */
  deletePersonalFood(
    input: { foodId: Uuid; baseRevision: number },
    opts: CommandOptions,
  ): Promise<Result<PersonalFood, CommandError<PersonalFoodError>>>;
}

type Stored = {
  id: Uuid;
  clientId: AccountId;
  name: string;
  basis: PersonalFoodBasis;
  energyUnit: EnergyUnit;
  energyValue: string;
  proteinPerBasis: string | null;
  fatPerBasis: string | null;
  carbohydratePerBasis: string | null;
  code?: string | null;
  entryDate: CivilDate;
  createdAt: string;
  updatedAt: string | null;
  deletedAt: string | null;
  revision: number;
};

/** The server sends a macro that was not entered as null (or leaves it out); the model leaves it out, never 0. */
function toPersonalFood(row: Omit<Stored, 'deletedAt'> & Partial<Pick<Stored, 'deletedAt'>>): PersonalFood {
  const { energyValue, proteinPerBasis, fatPerBasis, carbohydratePerBasis, code, deletedAt, ...rest } = row;
  void deletedAt; // a stored row's deletion mark is not part of the value
  const protein = canonical(proteinPerBasis ?? null);
  const fat = canonical(fatPerBasis ?? null);
  const carbs = canonical(carbohydratePerBasis ?? null);
  return {
    ...rest,
    energyValue: canonical(energyValue) as Decimal,
    ...(protein === null ? {} : { proteinPerBasis: protein }),
    ...(fat === null ? {} : { fatPerBasis: fat }),
    ...(carbs === null ? {} : { carbohydratePerBasis: carbs }),
    ...(code ? { code } : {}),
    revision: Number(row.revision),
  };
}

const COLUMNS =
  'id,clientId:client_id,name,basis,energyUnit:energy_unit,energyValue:energy_value::text,proteinPerBasis:protein_per_basis::text,fatPerBasis:fat_per_basis::text,carbohydratePerBasis:carbohydrate_per_basis::text,code,entryDate:entry_date,createdAt:created_at,updatedAt:updated_at,deletedAt:deleted_at,revision';

export const foodPersonalFoods: FoodPersonalFoods = {
  async listPersonalFoods({ accountId }) {
    const rows = await query<Stored>('food_personal_foods', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId && row.deletedAt === null)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((row) => toPersonalFood(row)),
    );
  },
  async savePersonalFood(input, opts) {
    const done = await runCommand<PersonalFood, PersonalFoodError>(SAVE, { p_food: input }, opts);
    return done.ok ? ok(toPersonalFood(done.value as unknown as Omit<Stored, 'deletedAt'>)) : done;
  },
  async deletePersonalFood(input, opts) {
    const done = await runCommand<PersonalFood, PersonalFoodError>(DELETE, { p_input: input }, opts);
    return done.ok ? ok(toPersonalFood(done.value as unknown as Omit<Stored, 'deletedAt'>)) : done;
  },
};
