// Routine suggestion adapter (Task 196, PT-257; PF-114): the owner's routine items and answers for a date, and confirm
// (C-FO-36) and skip (C-FO-37), one command each through `runCommand` (C-PL-01). Reads are the owner-only tables
// (row-level security decides, ADR-009; C-FO-45). The caller passes the same operation id on a retry. Kept apart from
// `FoodData` so the day screens and their fakes are unchanged. Imports only the backend door and the kernel (EN-3).
import { query, runCommand, type CommandError, type Truncated, type CommandName } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import type { RoutineItem, SuggestionState } from '../model/suggestions.ts';
import type { Weekday } from '../model/targets.ts';
import type { FoodEntry } from '../model/types.ts';
import { canonical, toEntry, type CommandOptions, type EntryRow, type ReadError } from './index.ts';

const CONFIRM: CommandName = 'food_confirm_suggestion';
const SKIP: CommandName = 'food_skip_suggestion';

/** C-FO-36 and C-FO-37 errors: `date` is `required`, `not_due` or `already_decided`; a foreign item is `not_found`. */
export type SuggestionError = Invalid<'date' | 'entryZone'> | NotFound;

export type RoutineSources = { items: RoutineItem[]; states: SuggestionState[] };

export interface FoodSuggestions {
  /** C-FO-45: the owner's items and their answers for the date (the model decides what is due). */
  getRoutineSources(input: { date: CivilDate; accountId: AccountId }): Promise<Result<RoutineSources, ReadError>>;
  /** C-FO-36: one ordinary `manual` entry from the item's template on the date. */
  confirmSuggestion(
    input: { itemId: Uuid; date: CivilDate; entryZone: IanaZone },
    opts: CommandOptions,
  ): Promise<
    Result<{ state: 'confirmed'; itemId: Uuid; date: CivilDate; entry: FoodEntry }, CommandError<SuggestionError>>
  >;
  /** C-FO-37: no entry; a skip is distinct from no response. */
  skipSuggestion(
    input: { itemId: Uuid; date: CivilDate },
    opts: CommandOptions,
  ): Promise<Result<{ state: 'skipped'; itemId: Uuid; date: CivilDate }, CommandError<SuggestionError>>>;
}

const ITEM_COLUMNS =
  'id,clientId:client_id,foodName:food_name,labelEnergyValue:label_energy_value::text,energyUnit:energy_unit,basis,preparationState:preparation_state,portionQuantity:portion_quantity::text,weekdays,active,revision';
const STATE_COLUMNS = 'itemId:item_id,date:suggestion_date,state,entryId:entry_id';

type ItemRow = Omit<RoutineItem, 'labelEnergyValue' | 'portionQuantity'> & {
  clientId: AccountId;
  labelEnergyValue: string;
  portionQuantity: string;
  revision: number;
};

const readError = (e: ReadError | Truncated | { kind: 'sql_error'; sqlstate: string }): ReadError =>
  e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e.kind === 'truncated' ? { kind: 'unconfirmed' } : e;

export const foodSuggestions: FoodSuggestions = {
  async getRoutineSources({ date, accountId }) {
    const [items, states] = await Promise.all([
      query<ItemRow>('food_routine_items', ITEM_COLUMNS, { client_id: accountId }),
      query<SuggestionState>('food_suggestion_states', STATE_COLUMNS, { suggestion_date: date }),
    ]);
    if (!items.ok) return err(readError(items.error));
    if (!states.ok) return err(readError(states.error));
    return ok({
      items: items.value
        .filter((row) => row.clientId === accountId)
        .map((row) => ({
          id: row.id,
          foodName: row.foodName,
          energyUnit: row.energyUnit,
          basis: row.basis,
          preparationState: row.preparationState,
          active: row.active,
          labelEnergyValue: canonical(row.labelEnergyValue) as Decimal,
          portionQuantity: canonical(row.portionQuantity) as Decimal,
          weekdays: row.weekdays.map(Number) as Weekday[],
          revision: Number(row.revision),
        })),
      states: states.value.filter((row) => row.date === date),
    });
  },
  async confirmSuggestion({ itemId, date, entryZone }, opts) {
    const done = await runCommand<
      { state: 'confirmed'; itemId: Uuid; date: CivilDate; entry: EntryRow },
      SuggestionError
    >(CONFIRM, { p_item_id: itemId, p_date: date, p_entry_zone: entryZone }, opts);
    return done.ok ? ok({ ...done.value, entry: toEntry(done.value.entry) }) : done;
  },
  skipSuggestion({ itemId, date }, opts) {
    return runCommand<{ state: 'skipped'; itemId: Uuid; date: CivilDate }, SuggestionError>(
      SKIP,
      { p_item_id: itemId, p_date: date },
      opts,
    );
  },
};
