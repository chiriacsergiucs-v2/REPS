// body data (C-BO-01..C-BO-03). Writes are one command each through `runCommand`; the list is read through the backend
// door under row-level security (the owner's rows only; the database decides, ADR-009).
import {
  overwrites,
  query,
  queryAll,
  readError,
  retryCommand,
  runCommand,
  type CommandError,
  type CommandName,
  type ReadError,
} from '@reps/backend';
import { canonicalDecimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { ActivityFactor } from '../model/body-stats.ts';
import type { Measurement, MeasurementError, MeasurementInput } from '../model/measurement.ts';
import type { BodyWeight } from '../model/weight.ts';
import type { BodyProfile, BodyProfileError, BodyProfileInput } from '../model/profile.ts';

export type BodyCommandOptions = { operationId: OperationId; accountId: AccountId };
/** What a delete answers without a current health consent (ADR-044): the record is a read and is left out. */
export type DeletedMeasurement = Pick<Measurement, 'id' | 'deletedAt' | 'revision'>;
type BodyResult<T> = Promise<Result<T, CommandError<MeasurementError>>>;

export interface BodyData {
  /** C-BO-01: `edit` is null for a new measurement. */
  saveMeasurement(
    input: { edit: { entryId: Uuid; baseRevision: number } | null; input: MeasurementInput },
    opts: BodyCommandOptions,
  ): BodyResult<Measurement>;
  /** C-BO-02: a soft delete, restored with `deleted: false`. */
  setMeasurementDeleted(
    input: { entryId: Uuid; baseRevision: number; deleted: boolean },
    opts: BodyCommandOptions,
  ): BodyResult<Measurement | DeletedMeasurement>;
  /** C-BO-04: every measurement of the signed-in account, for good; also without consent. */
  deleteAll(opts: BodyCommandOptions): BodyResult<{ removed: number }>;
  /** C-BO-09: every calorie target of the signed-in account, for good; also without consent. */
  deleteAllCalorieTargets(opts: BodyCommandOptions): BodyResult<{ removed: number }>;
  /** C-BO-03: the live measurements of the signed-in account. */
  listMeasurements(input: { accountId: AccountId }): Promise<Result<Measurement[], ReadError>>;
}

export interface BodyProfileData {
  /** Replaces the signed-in account's body profile. */
  saveProfile(
    input: BodyProfileInput,
    opts: BodyCommandOptions,
  ): Promise<Result<BodyProfile, CommandError<BodyProfileError>>>;
  /** The body profile of the signed-in account; null when there is none or no current health consent. */
  getProfile(input: { accountId: AccountId }): Promise<Result<BodyProfile | null, ReadError>>;
  /** The dated weights of the signed-in account; empty without current health consent. */
  listWeights(input: { accountId: AccountId }): Promise<Result<BodyWeight[], ReadError>>;
  /** Removes the body profile for good; also without consent. */
  deleteAllProfile(opts: BodyCommandOptions): BodyResult<{ removed: number }>;
}

const SAVE: CommandName = 'body_save_measurement';
const SET_DELETED: CommandName = 'body_set_measurement_deleted';
const DELETE_ALL: CommandName = 'body_delete_all_measurements';
const DELETE_TARGETS: CommandName = 'body_delete_all_calorie_targets';
const SAVE_PROFILE: CommandName = 'body_save_profile';
const DELETE_PROFILE: CommandName = 'body_delete_all_profile';
const PROFILE_COLUMNS =
  'accountId:client_id,sex,ageYears:age_years,heightCm:height_cm::text,weightKg:weight_kg::text,' +
  'activityFactor:activity_factor::text,healthFlag:health_flag,revision,updatedAt:updated_at';
const COLUMNS =
  'id,clientId:client_id,kind,value::text,unit,journalDate:journal_date,entryZone:entry_zone,deletedAt:deleted_at,revision';

export const bodyData: BodyData = {
  saveMeasurement({ edit, input }, opts) {
    return runCommand<Measurement, MeasurementError>(
      SAVE,
      { p_entry_id: edit?.entryId ?? null, p_base_revision: edit?.baseRevision ?? null, p_entry: input },
      edit ? { ...opts, overwrites: overwrites('body_measurement', edit.entryId) } : opts,
    );
  },
  setMeasurementDeleted({ entryId, baseRevision, deleted }, opts) {
    return runCommand<Measurement | DeletedMeasurement, MeasurementError>(
      SET_DELETED,
      { p_entry_id: entryId, p_base_revision: baseRevision, p_deleted: deleted },
      { ...opts, overwrites: overwrites('body_measurement', entryId) },
    );
  },
  // Neither delete is stored for the next launch: a late resend would delete rows added since (QG-15).
  deleteAll(opts) {
    return retryCommand<{ removed: number }, MeasurementError>(DELETE_ALL, {}, opts.operationId);
  },
  deleteAllCalorieTargets(opts) {
    return retryCommand<{ removed: number }, MeasurementError>(DELETE_TARGETS, {}, opts.operationId);
  },
  async listMeasurements({ accountId }) {
    const rows = await queryAll<Measurement>('body_measurement_entries', COLUMNS, 'id');
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId && row.deletedAt === null)
        .map((row) => ({ ...row, value: canonicalDecimal(row.value) })),
    );
  },
};

export const bodyProfileData: BodyProfileData = {
  saveProfile(input, opts) {
    return runCommand<BodyProfile, BodyProfileError>(
      SAVE_PROFILE,
      { p_input: input },
      { ...opts, overwrites: overwrites('body_profile', opts.accountId) },
    );
  },
  async getProfile({ accountId }) {
    const rows = await query<BodyProfile>('body_profiles', PROFILE_COLUMNS, { client_id: accountId });
    if (!rows.ok) return err(readError(rows.error));
    const row = rows.value[0];
    if (!row) return ok(null);
    const decimal = (value: string | null) => (value === null ? null : canonicalDecimal(value));
    return ok({
      ...row,
      heightCm: decimal(row.heightCm),
      weightKg: decimal(row.weightKg),
      // The stored scale may carry trailing zeros; the factor must read as one of the five.
      activityFactor: decimal(row.activityFactor) as ActivityFactor | null,
    });
  },
  async listWeights({ accountId }) {
    const rows = await queryAll<BodyWeight & { clientId: AccountId }>(
      'body_weights',
      'id,clientId:client_id,weightKg:weight_kg::text,recordedAt:recorded_at',
      'id',
    );
    if (!rows.ok) return err(readError(rows.error));
    return ok(
      rows.value
        .filter((row) => row.clientId === accountId)
        .map(({ weightKg, recordedAt }) => ({ weightKg: canonicalDecimal(weightKg), recordedAt })),
    );
  },
  deleteAllProfile(opts) {
    return retryCommand<{ removed: number }, MeasurementError>(DELETE_PROFILE, {}, opts.operationId);
  },
};
