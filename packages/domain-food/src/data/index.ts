// food data (C-FO-01..C-FO-07). Writes are one command each through `runCommand` (C-PL-01: operation id, pending
// record, typed errors); reads go through the backend door under row-level security (the owner's rows only, BR-047;
// the database decides, ADR-009). Screens receive this interface; the find-it harness passes an in-memory
// implementation of the same interface (ui-tests.md §2).
import { callFunction, query, readError, type ReadError as BackendReadError } from '@reps/backend';
import { runCommand, type CommandError, type CommandName, overwrites } from '@reps/backend';
import { canonicalDecimal, type Decimal } from '@reps/shared/decimal';
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import type { Fast, FastError } from '../model/fasting.ts';
import type {
  DayTotals,
  EnergyUnit,
  FoodEntry,
  FoodEntryRevision,
  FoodError,
  LabelEntryInput,
} from '../model/types.ts';
import type { WaterDay, WaterEntry, WaterEntryInput, WaterError } from '../model/water.ts';
import type { FoodGoal, GoalError, GoalInput } from '../model/goals.ts';
import {
  PER_BASIS_COLUMNS,
  PER_BASIS_FIELDS,
  type DayNutrientLine,
  type DayNutrients,
  type NutrientKey,
} from '../model/nutrients.ts';
import type { NutrientTarget, TargetError, TargetInput } from '../model/targets.ts';
import type { DayMacroLine, DayMacros, MacroKey } from '../model/totals.ts';

export type CommandOptions = { operationId: OperationId; accountId: AccountId };
type FoodCommandResult<T, E extends { kind: string } = FoodError> = Promise<Result<T, CommandError<E>>>;
export type ReadError = BackendReadError;
export type FoodDay = { entries: FoodEntry[]; totals: DayTotals };
/** C-FO-34 errors: the food errors and the date list's own (`required`, `too_many` above 7, `duplicate`; BR-049). */
export type RepeatError = FoodError | Invalid<'dates'>;

/**
 * What a delete answers without a current health consent (ADR-044): the record is a read and is left out. With a consent
 * a delete answers the whole record, and a restore always does.
 */
export type DeletedRecord = Pick<FoodEntry, 'id' | 'deletedAt' | 'revision'>;

export interface FoodData {
  /** C-FO-01. */
  saveFoodEntry(input: FoodEntryRevision, opts: CommandOptions): FoodCommandResult<FoodEntry>;
  /** C-FO-02; the slot and the time are changed only when given (ADR-036). */
  reviseFoodEntry(
    input: { entryId: Uuid; baseRevision: number; input: FoodEntryRevision },
    opts: CommandOptions,
  ): FoodCommandResult<FoodEntry>;
  /** C-FO-03. */
  deleteFoodEntry(
    input: { entryId: Uuid; baseRevision: number },
    opts: CommandOptions,
  ): FoodCommandResult<FoodEntry | DeletedRecord>;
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
   * C-FO-34 (Task 80, BR-049): one new entry per destination date (1 to 7, the source's own day not counted), saved
   * only on the dialog's Confirm; more than 7 is refused by the database, never cut.
   */
  repeatFoodEntry(
    input: { sourceId: Uuid; dates: CivilDate[] },
    opts: CommandOptions,
  ): FoodCommandResult<FoodEntry[], RepeatError>;
  /**
   * C-FO-06: the live entries of the day, oldest first, and the per-unit totals of the owner-only view. `accountId`
   * narrows the read to the owner's own rows: an account that is also a trainer can read a client's shared entries
   * (`food_entries_owner_or_granted`), and those never belong in its own journal (G-050).
   */
  getFoodDay(input: { date: CivilDate; accountId: AccountId }): Promise<Result<FoodDay, ReadError>>;
  /** C-FO-07: a deleted entry is returned with `deletedAt` (Undo, D-342); absent or unreadable is `not_found`. */
  getFoodEntry(input: { entryId: Uuid; accountId: AccountId }): Promise<Result<FoodEntry, NotFound | ReadError>>;
  /** C-FO-13 (F-091). */
  saveWaterEntry(input: WaterEntryInput, opts: CommandOptions): FoodCommandResult<WaterEntry, WaterError>;
  /** C-FO-14: `deleted: false` restores (Undo). */
  deleteWaterEntry(
    input: { entryId: Uuid; baseRevision: number; deleted: boolean },
    opts: CommandOptions,
  ): FoodCommandResult<WaterEntry | DeletedRecord, WaterError>;
  /** C-FO-15: the live entries of the day, oldest first, and the owner-only total (never a trainer read, D-477). */
  getWaterDay(input: { date: CivilDate; accountId: AccountId }): Promise<Result<WaterDay, ReadError>>;
  /** C-FO-17 (F-092). */
  startFast(input: { startedAt: Instant }, opts: CommandOptions): FoodCommandResult<Fast, FastError>;
  /** C-FO-18. */
  endFast(input: { fastId: Uuid; endedAt: Instant }, opts: CommandOptions): FoodCommandResult<Fast, FastError>;
  /** C-FO-19: `endedAt: null` keeps the fast open. */
  reviseFast(
    input: { fastId: Uuid; baseRevision: number; startedAt: Instant; endedAt: Instant | null },
    opts: CommandOptions,
  ): FoodCommandResult<Fast, FastError>;
  /** C-FO-20: the owner's fasts, newest start first. */
  getFasts(): Promise<Result<Fast[], ReadError>>;
  /** C-FO-22 (F-093): the client's own goal. */
  saveGoal(input: GoalInput, opts: CommandOptions): FoodCommandResult<FoodGoal, GoalError>;
  /** C-FO-24: the caller's own goals and the goals a trainer set while that trainer's nutrition grant stands. */
  getGoals(): Promise<Result<FoodGoal[], ReadError>>;
  /** C-FO-28 (F-094): per nutrient, the day total of entered values and the entries with and without a value. */
  getDayNutrients(input: { date: CivilDate; accountId: AccountId }): Promise<Result<DayNutrients, ReadError>>;
  /**
   * C-FO-32 (F-017, Task 77): per macro, the day total of entered values and the entries with and without a value,
   * from the owner-only view `food_day_macro_totals` (never a trainer read, AC-F003-04).
   */
  getDayMacros(input: { date: CivilDate; accountId: AccountId }): Promise<Result<DayMacros, ReadError>>;
  /** C-FO-29 (F-095). */
  saveNutrientTarget(input: TargetInput, opts: CommandOptions): FoodCommandResult<NutrientTarget, TargetError>;
  /** C-FO-30: the owner's targets, newest start first (never a trainer read, D-484). */
  getNutrientTargets(input: { accountId: AccountId }): Promise<Result<NutrientTarget[], ReadError>>;
}

// The food commands of contracts.md §3. `CommandName` holds each package's functions (src/platform/commands).
const SAVE: CommandName = 'food_save_entry';
const REVISE: CommandName = 'food_revise_entry';
const SET_DELETED: CommandName = 'food_set_entry_deleted';
const REPLACE: CommandName = 'food_replace_energy_only';
const SAVE_WATER: CommandName = 'food_save_water';
const SET_WATER_DELETED: CommandName = 'food_set_water_deleted';
const START_FAST: CommandName = 'food_start_fast';
const END_FAST: CommandName = 'food_end_fast';
const REVISE_FAST: CommandName = 'food_revise_fast';
const SAVE_GOAL: CommandName = 'food_save_goal';
const SAVE_TARGET: CommandName = 'food_save_target';
const REPEAT: CommandName = 'food_repeat_entry';

const WATER_COLUMNS =
  'id,clientId:client_id,journalDate:journal_date,amountMl:amount_ml,entryZone:entry_zone,deletedAt:deleted_at,revision,recordedAt:recorded_at';
const FASTS_PAGE = 100;
const FAST_COLUMNS = 'id,clientId:client_id,startedAt:started_at,endedAt:ended_at,revision';

/** PostgREST and the commands send timestamptz as "…+00:00"; the app holds UTC ISO instants (ADR-013). */
const instant = (value: string): Instant => new Date(value).toISOString() as Instant;
function toFast(row: Fast): Fast {
  return {
    ...row,
    startedAt: instant(row.startedAt),
    endedAt: row.endedAt === null ? null : instant(row.endedAt),
  };
}
function toFastError(error: FastError): FastError {
  return error.kind === 'already_open' ? { ...error, current: toFast(error.current) } : error;
}

/** PostgREST aliases and casts: camelCase keys, decimals as text (never a binary float, D-408). */
const ENTRY_COLUMNS = [
  'id',
  'clientId:client_id',
  'route',
  'catalogProductId:catalog_product_id',
  'personalFoodId:personal_food_id',
  'recipeId:recipe_id',
  'foodName:food_name',
  'labelEnergyValue:label_energy_value::text',
  'energyUnit:energy_unit',
  'basis',
  'preparationState:preparation_state',
  'portionQuantity:portion_quantity::text',
  'portionMeasure:portion_measure',
  'energyValue:energy_value::text',
  ...PER_BASIS_COLUMNS,
  'journalDate:journal_date',
  'entryZone:entry_zone',
  'copiedFrom:copied_from',
  'replacedBy:replaced_by',
  'recordedAt:recorded_at',
  'updatedAt:updated_at',
  'deletedAt:deleted_at',
  'revision',
  // Owner-only table (ADR-036 point 6): a trainer's read answers null here.
  'details:food_entry_details(mealSlotId:meal_slot_id,eatenAt:eaten_at)',
].join(',');
const TOTAL_COLUMNS =
  'journalDate:journal_date,unit:energy_unit,totalUnrounded:total_unrounded::text,entryCount:entry_count';

/** "90.00" → "90": numeric text keeps its scale; the app holds canonical decimals. */
export function canonical(value: string | null): Decimal | null {
  return value === null ? null : canonicalDecimal(value);
}

export type EntryRow = Omit<FoodEntry, 'labelEnergyValue' | 'energyValue'> & {
  labelEnergyValue: string;
  energyValue: string;
  details?: { mealSlotId: Uuid | null; eatenAt: string | null } | null;
};

export const GOAL_COLUMNS =
  'id,clientId:client_id,setBy:set_by,energyValue:energy_value::text,energyUnit:energy_unit,proteinG:protein_g::text,fatG:fat_g::text,carbohydrateG:carbohydrate_g::text,effectiveFrom:effective_from,revision';
type GoalRow = {
  id: Uuid;
  clientId: AccountId;
  setBy: AccountId;
  energyValue: string;
  energyUnit: EnergyUnit;
  proteinG: string | null;
  fatG: string | null;
  carbohydrateG: string | null;
  effectiveFrom: CivilDate;
  revision: number;
};
/** A goal as the table read returns it (the trainer's read of a client's goals, C-FO-25). */
export function toGoalFromRow(row: GoalRow): FoodGoal {
  return {
    id: row.id,
    clientId: row.clientId,
    setBy: row.setBy,
    energy: { value: canonical(row.energyValue) as Decimal, unit: row.energyUnit },
    proteinG: canonical(row.proteinG),
    fatG: canonical(row.fatG),
    carbohydrateG: canonical(row.carbohydrateG),
    effectiveFrom: row.effectiveFrom,
    revision: row.revision,
  };
}
/** A goal as the commands and `food_get_goals` return it: decimals are text; canonical form is applied here. */
export function toGoal(goal: FoodGoal): FoodGoal {
  return {
    ...goal,
    energy: { ...goal.energy, value: canonical(goal.energy.value) as Decimal },
    proteinG: canonical(goal.proteinG),
    fatG: canonical(goal.fatG),
    carbohydrateG: canonical(goal.carbohydrateG),
  };
}
const TARGET_COLUMNS =
  'id,clientId:client_id,nutrient,amount:amount::text,unit,weekday,effectiveFrom:effective_from,revision';
const toTarget = (target: NutrientTarget): NutrientTarget => ({
  ...target,
  amount: canonical(target.amount) as Decimal,
});
const NUTRIENT_COLUMNS =
  'journalDate:journal_date,nutrient,total:total_unrounded::text,entriesWithValue:entries_with_value,entriesWithout:entries_without';
type NutrientRow = {
  journalDate: CivilDate;
  nutrient: NutrientKey;
  total: string;
  entriesWithValue: number;
  entriesWithout: number;
};

const MACRO_COLUMNS =
  'journalDate:journal_date,macro,total:total_unrounded::text,entriesWithValue:entries_with_value,entriesWithout:entries_without';
type MacroRow = {
  journalDate: CivilDate;
  macro: MacroKey;
  total: string;
  entriesWithValue: number;
  entriesWithout: number;
};

export function toEntry(row: EntryRow): FoodEntry {
  const { details, catalogProductId, personalFoodId, recipeId, ...entry } = row;
  const mealSlotId = details ? details.mealSlotId : row.mealSlotId;
  const eatenAt = details ? details.eatenAt : row.eatenAt;
  return {
    ...entry,
    ...(mealSlotId ? { mealSlotId } : {}),
    ...(catalogProductId ? { catalogProductId } : {}),
    ...(personalFoodId ? { personalFoodId } : {}),
    ...(recipeId ? { recipeId } : {}),
    labelEnergyValue: canonical(row.labelEnergyValue) as Decimal,
    energyValue: canonical(row.energyValue) as Decimal,
    portionQuantity: canonical(row.portionQuantity),
    ...(Object.fromEntries(PER_BASIS_FIELDS.map((field) => [field, canonical(row[field] ?? null)])) as Pick<
      FoodEntry,
      (typeof PER_BASIS_FIELDS)[number]
    >),
    ...(eatenAt ? { eatenAt: instant(eatenAt) } : {}),
  };
}

type WaterRow = WaterEntry & { recordedAt: string };
type WaterTotalRow = { journalDate: CivilDate; totalMl: number };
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
      { ...opts, overwrites: overwrites('entry', entryId) },
    );
    if (revised.ok) return ok(toEntry(revised.value as EntryRow));
    const error = revised.error as FoodError;
    // The stale value carries the current entry in the same form as every other read.
    return error.kind === 'stale_revision'
      ? err({ ...error, current: toEntry(error.current as EntryRow) } as typeof revised.error)
      : revised;
  },
  async deleteFoodEntry({ entryId, baseRevision }, opts) {
    const done = await runCommand<EntryRow | DeletedRecord, FoodError>(
      SET_DELETED,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: true },
      opts,
    );
    if (!done.ok) return done;
    return ok('energyValue' in done.value ? toEntry(done.value) : done.value);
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
  async repeatFoodEntry({ sourceId, dates }, opts) {
    const done = await runCommand<{ entries: EntryRow[] }, RepeatError>(
      REPEAT,
      { p_source_id: sourceId, p_dates: dates },
      opts,
    );
    return done.ok ? ok(done.value.entries.map(toEntry)) : done;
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
  saveWaterEntry(input, opts) {
    return runCommand<WaterEntry, WaterError>(SAVE_WATER, { p_entry: input }, opts);
  },
  deleteWaterEntry({ entryId, baseRevision, deleted }, opts) {
    return runCommand<WaterEntry | DeletedRecord, WaterError>(
      SET_WATER_DELETED,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: deleted },
      opts,
    );
  },
  async getWaterDay({ date, accountId }) {
    const day = { journal_date: date };
    const [rows, totals] = await Promise.all([
      query<WaterRow>('food_water_entries', WATER_COLUMNS, { ...day, client_id: accountId }),
      query<WaterTotalRow>('food_water_day_totals', 'journalDate:journal_date,totalMl:total_ml', day),
    ]);
    if (!rows.ok) return err(readError(rows.error));
    if (!totals.ok) return err(readError(totals.error));
    const entries = rows.value
      .filter((row) => row.clientId === accountId && row.journalDate === date && row.deletedAt === null)
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
      .map((row) => ({
        id: row.id,
        clientId: row.clientId,
        journalDate: row.journalDate,
        amountMl: row.amountMl,
        entryZone: row.entryZone,
        deletedAt: row.deletedAt,
        revision: row.revision,
      }));
    const total = totals.value.find((row) => row.journalDate === date);
    return ok({ entries, totalMl: total ? Number(total.totalMl) : 0 });
  },
  async startFast(input, opts) {
    const done = await runCommand<Fast, FastError>(
      START_FAST,
      { p_started_at: input.startedAt },
      { ...opts, overwrites: overwrites('open_fast') },
    );
    if (done.ok) return ok(toFast(done.value));
    return err(toFastError(done.error as FastError) as typeof done.error);
  },
  async endFast({ fastId, endedAt }, opts) {
    const done = await runCommand<Fast, FastError>(
      END_FAST,
      { p_fast_id: fastId, p_ended_at: endedAt },
      { ...opts, overwrites: overwrites('end_fast', fastId) },
    );
    return done.ok ? ok(toFast(done.value)) : done;
  },
  async reviseFast({ fastId, baseRevision, startedAt, endedAt }, opts) {
    const done = await runCommand<Fast, FastError>(
      REVISE_FAST,
      { p_fast_id: fastId, p_base_revision: baseRevision, p_started_at: startedAt, p_ended_at: endedAt },
      { ...opts, overwrites: overwrites('revise_fast', fastId) },
    );
    if (done.ok) return ok(toFast(done.value));
    const error = done.error as FastError;
    return err(
      (error.kind === 'stale_revision'
        ? { ...error, current: toFast(error.current) }
        : toFastError(error)) as typeof done.error,
    );
  },
  async getFasts() {
    // Only the newest page: the screens show the open fast and the latest finished ones.
    const rows = await query<Fast>(
      'food_fasts',
      FAST_COLUMNS,
      {},
      undefined,
      { column: 'started_at', ascending: false },
      { from: 0, size: FASTS_PAGE },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.map(toFast).sort((a, b) => b.startedAt.localeCompare(a.startedAt)));
  },
  saveGoal(input, opts) {
    return runCommand<FoodGoal, GoalError>(
      SAVE_GOAL,
      { p_input: input },
      { ...opts, overwrites: overwrites('goal', input.effectiveFrom) },
    ).then((done) => (done.ok ? ok(toGoal(done.value)) : done));
  },
  async getGoals() {
    const outcome = await callFunction('food_get_goals', {});
    if (outcome.kind === 'answer') return ok((outcome.body as FoodGoal[]).map(toGoal));
    return err(readError(outcome));
  },
  async getDayNutrients({ date, accountId }) {
    void accountId;
    const rows = await query<NutrientRow>('food_day_nutrients', NUTRIENT_COLUMNS, { journal_date: date });
    if (!rows.ok) return err(readError(rows.error));
    const lines: DayNutrientLine[] = rows.value
      .filter((row) => row.journalDate === date)
      .map((row) => ({
        nutrient: row.nutrient,
        total: canonical(row.total) as Decimal,
        entriesWithValue: Number(row.entriesWithValue),
        entriesWithout: Number(row.entriesWithout),
      }));
    return ok({ journalDate: date, lines });
  },
  async getDayMacros({ date, accountId }) {
    // The view already filters on the caller (owner-only); the date narrows the read (G-026).
    void accountId;
    const rows = await query<MacroRow>('food_day_macro_totals', MACRO_COLUMNS, { journal_date: date });
    if (!rows.ok) return err(readError(rows.error));
    const lines: DayMacroLine[] = rows.value
      .filter((row) => row.journalDate === date)
      .map((row) => ({
        macro: row.macro,
        total: canonical(row.total) as Decimal,
        entriesWithValue: Number(row.entriesWithValue),
        entriesWithout: Number(row.entriesWithout),
      }));
    return ok({ journalDate: date, lines });
  },
  saveNutrientTarget(input, opts) {
    return runCommand<NutrientTarget, TargetError>(
      SAVE_TARGET,
      { p_input: input },
      { ...opts, overwrites: overwrites('target', input.nutrient, input.weekday, input.effectiveFrom) },
    ).then((done) => (done.ok ? ok(toTarget(done.value)) : done));
  },
  async getNutrientTargets({ accountId }) {
    const rows = await query<NutrientTarget>(
      'food_nutrient_targets',
      TARGET_COLUMNS,
      { client_id: accountId },
      undefined,
      {
        column: 'created_at',
        ascending: false,
      },
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .map(toTarget)
        // A stable sort: on the same start the one saved last stays first.
        .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom)),
    );
  },
};
