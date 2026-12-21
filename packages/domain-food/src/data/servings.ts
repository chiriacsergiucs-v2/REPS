// Servings adapter (Task 194, PT-255; PF-113, F-030; contract C-FO-64): save a named serving of one personal food through
// `runCommand` (C-PL-01) and read the owner's servings under row-level security. The caller holds the operation id and
// passes the same one on a retry, so the server answers the first result and writes once (ADR-010); this file never makes
// a new id. Imports only the backend door and the kernel, no other domain (EN-3).
import { query, readError, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { ServingField, ServingValues } from '../model/serving.ts';
import { canonical, type CommandOptions, type ReadError } from './index.ts';

const SAVE: CommandName = 'food_save_serving';

/** The Serving value of C-FO-64: grams canonical. A serving belongs to one personal food (AC 2). */
export type Serving = {
  id: Uuid;
  foodId: Uuid;
  clientId: AccountId;
  name: string;
  grams: Decimal;
  preparationState: 'as_sold' | 'prepared' | 'not_stated';
  createdAt: string;
};

/** C-FO-64 input: the food it belongs to and the checked values. */
export type ServingInput = ServingValues & { foodId: Uuid };

/** C-FO-64 errors: a refusal names the field, a food that is not the caller's is `not_found`. */
export type ServingError = Invalid<ServingField | 'foodId' | 'preparationState'> | NotFound | CommonCommandError;

export interface FoodServings {
  /** The owner's servings, oldest first (row-level security decides). */
  listServings(input: { accountId: AccountId }): Promise<Result<Serving[], ReadError>>;
  /** C-FO-64. */
  saveServing(input: ServingInput, opts: CommandOptions): Promise<Result<Serving, CommandError<ServingError>>>;
}

type Stored = Omit<Serving, 'grams'> & { grams: string };

const COLUMNS =
  'id,foodId:food_id,clientId:client_id,name,grams:grams::text,preparationState:preparation_state,createdAt:created_at';

const toServing = (row: Stored): Serving => ({ ...row, grams: canonical(row.grams) as Decimal });

export const foodServings: FoodServings = {
  async listServings({ accountId }) {
    const rows = await query<Stored>('food_personal_servings', COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map(toServing),
    );
  },
  async saveServing(input, opts) {
    const done = await runCommand<Serving, ServingError>(SAVE, { p_serving: input }, opts);
    return done.ok ? ok(toServing(done.value as unknown as Stored)) : done;
  },
};
