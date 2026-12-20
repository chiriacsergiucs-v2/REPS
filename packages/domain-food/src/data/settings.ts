// Food settings adapter (Task 305, PT-602; PF-021): reads the owner's `food_settings` row (C-FO-51) and saves the
// net-carbohydrate switch through `food_set_settings` (C-FO-40) with `runCommand` (C-PL-01). The caller holds the
// operation id and passes the same one on a retry (ADR-010). A missing row is the default, off. Owner-only: row-level
// security decides the read (ADR-009). Kept apart from `FoodData` so the day screens and their fakes are unchanged.
// Imports only the backend door and the kernel, no other domain (EN-3).
import { query, runCommand, type CommandError, type CommandName } from '@reps/backend';
import type { Invalid } from '@reps/shared/errors';
import type { AccountId } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CommandOptions, ReadError } from './index.ts';

const SET: CommandName = 'food_set_settings';

export type FoodSettings = { netCarbsMode: boolean; revision: number };
export type FoodSettingsError = Invalid<'netCarbsMode'>;

export interface FoodSettingsData {
  /** C-FO-51: the owner's settings; no row yet reads as the default (net carbohydrate off, revision 0). */
  getSettings(input: { accountId: AccountId }): Promise<Result<FoodSettings, ReadError>>;
  /** C-FO-40: the switch; a repeat of the operation id returns the stored result. */
  setNetCarbsMode(
    netCarbsMode: boolean,
    opts: CommandOptions,
  ): Promise<Result<FoodSettings, CommandError<FoodSettingsError>>>;
}

type Row = { clientId: AccountId; netCarbsMode: boolean; revision: number };

export const foodSettings: FoodSettingsData = {
  async getSettings({ accountId }) {
    const rows = await query<Row>('food_settings', 'clientId:client_id,netCarbsMode:net_carbs_mode,revision', {
      client_id: accountId,
    });
    if (!rows.ok)
      return err(
        rows.error.kind === 'sql_error'
          ? { kind: 'unauthenticated' }
          : rows.error.kind === 'truncated'
            ? { kind: 'unconfirmed' }
            : rows.error,
      );
    const row = rows.value.find((r) => r.clientId === accountId);
    return ok(
      row ? { netCarbsMode: row.netCarbsMode, revision: Number(row.revision) } : { netCarbsMode: false, revision: 0 },
    );
  },
  async setNetCarbsMode(netCarbsMode, opts) {
    const done = await runCommand<{ clientId: AccountId; netCarbsMode: boolean; revision: number }, FoodSettingsError>(
      SET,
      { p_input: { netCarbsMode } },
      opts,
    );
    return done.ok ? ok({ netCarbsMode: done.value.netCarbsMode, revision: Number(done.value.revision) }) : done;
  },
};
