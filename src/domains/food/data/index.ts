// food data (C-FO-01..C-FO-07). Writes are one command each through `runCommand` (C-PL-01: operation id, pending
// record, typed errors); reads go through the backend door under row-level security (the owner's rows only, BR-047;
// the database decides, ADR-009). Screens receive this interface; the find-it harness passes an in-memory
// implementation of the same interface (ui-tests.md §2).
import { query } from '../../../platform/backend/index.ts';
import { runCommand, type CommandError, type CommandName } from '../../../platform/commands/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { NotFound, Transport, Unauthenticated } from '../../../shared/errors.ts';
import type { AccountId, OperationId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { CivilDate } from '../../../shared/time.ts';
import type { DayTotals, EnergyUnit, FoodEntry, FoodEntryInput, FoodError, LabelEntryInput } from '../model/types.ts';

export type CommandOptions = { operationId: OperationId; accountId: AccountId };
type FoodCommandResult<T> = Promise<Result<T, CommandError<FoodError>>>;
export type ReadError = Unauthenticated | Transport;
export type FoodDay = { entries: FoodEntry[]; totals: DayTotals };

export interface FoodData {
  /** C-FO-01. */
  saveFoodEntry(input: FoodEntryInput, opts: CommandOptions): FoodCommandResult<FoodEntry>;
  /** C-FO-02. */
  reviseFoodEntry(
    input: { entryId: Uuid; baseRevision: number; input: FoodEntryInput },
    opts: CommandOptions,
  ): FoodCommandResult<FoodEntry>;
  /** C-FO-03. */
  deleteFoodEntry(input: { entryId: Uuid; baseRevision: number }, opts: CommandOptions): FoodCommandResult<FoodEntry>;
  /** C-FO-04. */
  undoDeleteFoodEntry(
    input: { entryId: Uuid; baseRevision: number },
    opts: CommandOptions,
  ): FoodCommandResult<FoodEntry>;
  /** C-FO-05. */
  replaceEnergyOnlyEntry(
    input: { entryId: Uuid; baseRevision: number; input: LabelEntryInput },
    opts: CommandOptions,
  ): FoodCommandResult<{ replacement: FoodEntry; replacedId: Uuid }>;
  /**
   * C-FO-06: the live entries of the day, oldest first, and the per-unit totals of the owner-only view. `accountId`
   * narrows the read to the owner's own rows: an account that is also a trainer can read a client's shared entries
   * (`food_entries_owner_or_granted`), and those never belong in its own journal (G-050).
   */
  getFoodDay(input: { date: CivilDate; accountId: AccountId }): Promise<Result<FoodDay, ReadError>>;
  /** C-FO-07: a deleted entry is returned with `deletedAt` (Undo, D-342); absent or unreadable is `not_found`. */
  getFoodEntry(input: { entryId: Uuid; accountId: AccountId }): Promise<Result<FoodEntry, NotFound | ReadError>>;
}

// The food commands of contracts.md §3. `CommandName` holds each package's functions (src/platform/commands).
const SAVE: CommandName = 'food_save_entry';
const REVISE: CommandName = 'food_revise_entry';
const SET_DELETED: CommandName = 'food_set_entry_deleted';
const REPLACE: CommandName = 'food_replace_energy_only';

/** PostgREST aliases and casts: camelCase keys, decimals as text (never a binary float, D-408). */
const ENTRY_COLUMNS = [
  'id',
  'clientId:client_id',
  'route',
  'foodName:food_name',
  'labelEnergyValue:label_energy_value::text',
  'energyUnit:energy_unit',
  'basis',
  'preparationState:preparation_state',
  'portionQuantity:portion_quantity::text',
  'portionMeasure:portion_measure',
  'energyValue:energy_value::text',
  'proteinPerBasis:protein_per_basis::text',
  'fatPerBasis:fat_per_basis::text',
  'carbohydratePerBasis:carbohydrate_per_basis::text',
  'journalDate:journal_date',
  'entryZone:entry_zone',
  'copiedFrom:copied_from',
  'replacedBy:replaced_by',
  'recordedAt:recorded_at',
  'updatedAt:updated_at',
  'deletedAt:deleted_at',
  'revision',
].join(',');
const TOTAL_COLUMNS =
  'journalDate:journal_date,unit:energy_unit,totalUnrounded:total_unrounded::text,entryCount:entry_count';

/** "90.00" → "90": numeric text keeps its scale; the app holds canonical decimals. */
function canonical(value: string | null): Decimal | null {
  if (value === null) return null;
  if (!value.includes('.')) return value as Decimal;
  const trimmed = value.replace(/0+$/, '').replace(/\.$/, '');
  return (trimmed === '-0' ? '0' : trimmed) as Decimal;
}

export type EntryRow = Omit<FoodEntry, 'labelEnergyValue' | 'energyValue'> & {
  labelEnergyValue: string;
  energyValue: string;
};

export function toEntry(row: EntryRow): FoodEntry {
  return {
    ...row,
    labelEnergyValue: canonical(row.labelEnergyValue) as Decimal,
    energyValue: canonical(row.energyValue) as Decimal,
    portionQuantity: canonical(row.portionQuantity),
    proteinPerBasis: canonical(row.proteinPerBasis),
    fatPerBasis: canonical(row.fatPerBasis),
    carbohydratePerBasis: canonical(row.carbohydratePerBasis),
  };
}

function readError(e: ReadError | { kind: 'sql_error'; sqlstate: string }): ReadError {
  return e.kind === 'sql_error' ? { kind: 'unauthenticated' } : e;
}

type TotalRow = { journalDate: CivilDate; unit: EnergyUnit; totalUnrounded: string; entryCount: number };

export const foodData: FoodData = {
  async saveFoodEntry(input, opts) {
    const saved = await runCommand<FoodEntry, FoodError>(SAVE, { p_entry: input }, opts);
    return saved.ok ? ok(toEntry(saved.value as EntryRow)) : saved;
  },
  async reviseFoodEntry({ entryId, baseRevision, input }, opts) {
    const revised = await runCommand<FoodEntry, FoodError>(
      REVISE,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_entry: input },
      opts,
    );
    return revised.ok ? ok(toEntry(revised.value as EntryRow)) : revised;
  },
  async deleteFoodEntry({ entryId, baseRevision }, opts) {
    const done = await runCommand<FoodEntry, FoodError>(
      SET_DELETED,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: true },
      opts,
    );
    return done.ok ? ok(toEntry(done.value as EntryRow)) : done;
  },
  async undoDeleteFoodEntry({ entryId, baseRevision }, opts) {
    const done = await runCommand<FoodEntry, FoodError>(
      SET_DELETED,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: false },
      opts,
    );
    return done.ok ? ok(toEntry(done.value as EntryRow)) : done;
  },
  async replaceEnergyOnlyEntry({ entryId, baseRevision, input }, opts) {
    const done = await runCommand<{ replacement: FoodEntry; replacedId: Uuid }, FoodError>(
      REPLACE,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_entry: input },
      opts,
    );
    return done.ok
      ? ok({ replacement: toEntry(done.value.replacement as EntryRow), replacedId: done.value.replacedId })
      : done;
  },
  async getFoodDay({ date, accountId }) {
    // Both reads ask for the one journal date (G-026); the entries also ask for the owner's rows only (G-050). The
    // totals view already filters on the caller. Row-level security still decides which rows are readable.
    const day = { journal_date: date };
    const [rows, totals] = await Promise.all([
      query<EntryRow>('food_entries', ENTRY_COLUMNS, { ...day, client_id: accountId }),
      query<TotalRow>('food_day_totals', TOTAL_COLUMNS, day),
    ]);
    if (!rows.ok) return err(readError(rows.error));
    if (!totals.ok) return err(readError(totals.error));
    const entries = rows.value
      .filter((row) => row.clientId === accountId && row.journalDate === date && row.deletedAt === null)
      .map(toEntry)
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt));
    const lines = totals.value
      .filter((row) => row.journalDate === date)
      .map((row) => ({
        unit: row.unit,
        totalUnrounded: canonical(row.totalUnrounded) as Decimal,
        entryCount: Number(row.entryCount),
      }));
    return ok({ entries, totals: { journalDate: date, lines } });
  },
  async getFoodEntry({ entryId, accountId }) {
    const rows = await query<EntryRow>('food_entries', ENTRY_COLUMNS, { id: entryId, client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value.find((r) => r.id === entryId && r.clientId === accountId);
    return row ? ok(toEntry(row)) : err({ kind: 'not_found' });
  },
};
