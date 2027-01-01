// strength server surface (C-ST-02, C-ST-03, C-ST-08..C-ST-24). Writes are one command each through
// `runCommand` (C-PL-01: operation id, pending record, typed errors); reads go through the backend door under
// row-level security (the owner's rows only; the database decides, ADR-009). The find-it harness passes an in-memory
// implementation of `StrengthServer` (ui-tests.md §2).
import {
  callFunction,
  query,
  queryAll,
  readError,
  type RpcOutcome,
  type ReadError as BackendReadError,
} from '@reps/backend';
import { runCommand, type CommandError, type CommandName, overwrites } from '@reps/backend';
import { canonicalDecimal as canonical, type Decimal } from '@reps/shared/decimal';
import type { NotFound } from '@reps/shared/errors';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, CivilMonth, Instant } from '@reps/shared/time';
import type {
  CalendarDay,
  Equipment,
  Exercise,
  ExerciseRecords,
  LoadUnit,
  PerformedSet,
  PlatePair,
  Reminder,
  RestTimer,
  ResumeSource,
  StrengthError,
  StrengthLocation,
  WorkoutSession,
} from '../model/types.ts';
import { lastDayOf } from '../model/calendar.ts';

export type CommandOptions = { operationId: OperationId; accountId: AccountId };
export type ReadError = BackendReadError;
export type StrengthCommandResult<T> = Promise<Result<T, CommandError<StrengthError>>>;
export type FinishAnswer = { sessionId: Uuid; revision: number; confirmedAt: Instant; setCount: number };
export type ReassignAnswer = {
  changedSetCount: number;
  sessionsWithNotes: { sessionId: Uuid; sessionDate: CivilDate; revision: number; noteCount: number }[];
};
/** C-ST-53: an exercise and where its heaviest load was reached. */
export type RecentRecord = { id: Uuid; best: NonNullable<ExerciseRecords['heaviest']> };
export type RevisedSet = {
  id: Uuid;
  exerciseId: Uuid;
  position: number;
  loadValue: Decimal;
  loadUnit: LoadUnit;
  reps: number;
  /** Sent to put a deleted set back (D-342). For a set the session holds, an absent key keeps the stored value. */
  groupId?: Uuid;
  isWarmup?: boolean;
  effort?: number;
  /** Read by the server only when the set is inserted. */
  excludedFromComparison?: boolean;
};

/**
 * What a delete answers without a current health consent (ADR-044): the record is a read and is left out. With a consent
 * a delete answers the whole record, and a restore always does.
 */
export type DeletedSession = Pick<WorkoutSession, 'id' | 'deletedAt' | 'revision'>;
export type DeletedReminder = Pick<Reminder, 'exerciseId' | 'deletedAt' | 'revision'>;

export interface StrengthServer {
  listExercises(): Promise<Result<Exercise[], ReadError>>;
  /** C-ST-02: an existing name key answers the existing exercise with `created: false` (D-309). */
  createExercise(
    name: string,
    opts: CommandOptions,
    /** Set when the name was picked from the shared catalog. */
    catalogExerciseId?: Uuid,
  ): StrengthCommandResult<{ exercise: Exercise; created: boolean }>;
  /** C-ST-03. */
  renameExercise(
    input: { exerciseId: Uuid; baseRevision: number; name: string },
    opts: CommandOptions,
  ): StrengthCommandResult<Exercise>;
  /** C-ST-08; a retry passes the draft's stored operation id and the same payload (BR-019). */
  finishSession(payload: Record<string, unknown>, opts: CommandOptions): StrengthCommandResult<FinishAnswer>;
  /** C-ST-11 part (b). */
  resumeSet(exerciseId: Uuid): Promise<Result<ResumeSource | null, ReadError>>;
  /**
   * C-ST-12: live sessions between two civil dates (null = open), newest first. `limit` keeps only the newest that many
   * (Task 782); left out, every session in the span is read.
   */
  listSessions(
    from: CivilDate | null,
    to: CivilDate | null,
    limit?: number,
  ): Promise<Result<WorkoutSession[], ReadError>>;
  /**
   * C-ST-12 for one exercise (Task 782, `strength_list_exercise_sessions`): the live sessions that hold a set of the
   * exercise, newest first, each with only that exercise's sets. `limit` keeps only the newest that many; left out, every
   * such session is read. For the exercise history, its records and estimate, and the reassign list.
   */
  listExerciseSessions(exerciseId: Uuid, limit?: number): Promise<Result<WorkoutSession[], ReadError>>;
  /**
   * C-ST-53 (`strength_recent_records`): the heaviest load (C-ST-28) of the `count` most recently trained exercises that
   * have one, most recent first.
   */
  listRecentRecords(count: number): Promise<Result<RecentRecord[], ReadError>>;
  /** C-ST-13. */
  getSession(id: Uuid): Promise<Result<WorkoutSession, NotFound | ReadError>>;
  /** C-ST-09: the full ordered set list. */
  reviseSession(
    input: { sessionId: Uuid; baseRevision: number; sessionDate: CivilDate; sets: RevisedSet[] },
    opts: CommandOptions,
  ): StrengthCommandResult<WorkoutSession>;
  /** C-ST-10 and its Undo (D-342). */
  setSessionDeleted(
    input: { sessionId: Uuid; baseRevision: number; deleted: boolean },
    opts: CommandOptions,
  ): StrengthCommandResult<WorkoutSession | DeletedSession>;
  /**
   * C-ST-34 (Task 244): move the named sets to another exercise; only the exercise reference and the session revision
   * change. The answer names the changed sessions that carry trainer notes (a count only, never the text).
   */
  reassignSets(
    input: { setIds: Uuid[]; exerciseId: Uuid },
    opts: CommandOptions,
  ): StrengthCommandResult<ReassignAnswer>;
  /** C-ST-14: the days of one month with at least one live session. */
  calendarDays(month: CivilMonth): Promise<Result<CalendarDay[], ReadError>>;
  restTimers(): Promise<Result<RestTimer[], ReadError>>;
  /** C-ST-15; base revision 0 = no setting yet. */
  setRestTimer(
    input: { exerciseId: Uuid; baseRevision: number; enabled: boolean; durationSeconds: number | null },
    opts: CommandOptions,
  ): StrengthCommandResult<RestTimer>;
  equipment(): Promise<Result<Equipment | null, ReadError>>;
  /** C-ST-19; base revision 0 = nothing saved yet. */
  saveEquipment(
    input: { baseRevision: number; equipment: Omit<Equipment, 'revision'> },
    opts: CommandOptions,
  ): StrengthCommandResult<Equipment>;
  reminders(): Promise<Result<Reminder[], ReadError>>;
  /** C-ST-21. */
  saveReminder(
    input: { exerciseId: Uuid; baseRevision: number; body: string },
    opts: CommandOptions,
  ): StrengthCommandResult<Reminder>;
  /** C-ST-22 and its Undo. */
  setReminderDeleted(
    input: { exerciseId: Uuid; baseRevision: number; deleted: boolean },
    opts: CommandOptions,
  ): StrengthCommandResult<Reminder | DeletedReminder>;
}

// The strength commands of contracts.md §3 (members of the platform's `CommandName` union).
const CREATE: CommandName = 'strength_create_exercise';
const RENAME: CommandName = 'strength_rename_exercise';
const FINISH: CommandName = 'strength_finish_session';
const REVISE: CommandName = 'strength_revise_session';
const SET_DELETED: CommandName = 'strength_set_session_deleted';
const REASSIGN: CommandName = 'strength_reassign_sets';
const SET_TIMER: CommandName = 'strength_set_rest_timer';
const SAVE_EQUIPMENT: CommandName = 'strength_save_equipment';
const CREATE_LOCATION: CommandName = 'strength_create_location';
const SET_LOCATION_EQUIPMENT: CommandName = 'strength_set_location_equipment';
const RENAME_LOCATION: CommandName = 'strength_rename_location';
const DELETE_LOCATION: CommandName = 'strength_delete_location';
const SET_EXERCISE_EQUIPMENT: CommandName = 'strength_set_exercise_equipment';
const SAVE_REMINDER: CommandName = 'strength_save_reminder';
const SET_REMINDER_DELETED: CommandName = 'strength_set_reminder_deleted';

type RawSet = Omit<PerformedSet, 'loadValue' | 'groupId' | 'effort'> & {
  loadValue: string;
  groupId?: Uuid | null;
  effort?: number | null;
};
type RawSession = Omit<WorkoutSession, 'sets'> & { sets: RawSet[] };

export function toSession(raw: RawSession): WorkoutSession {
  return {
    ...raw,
    sets: raw.sets.map(({ groupId, isWarmup, effort, ...s }) => ({
      ...s,
      loadValue: canonical(s.loadValue),
      // Task 237: the owner reads carry a null group and a false flag for a plain set; the typed set leaves the keys out.
      ...(groupId ? { groupId } : {}),
      ...(isWarmup === true ? { isWarmup } : {}),
      // Task 242: the trainer reads return a null rating for an unrated set; the typed set leaves the key out.
      ...(typeof effort === 'number' ? { effort } : {}),
    })),
  };
}

/** A read-only SQL function (invoker rights, RLS applies). */
export async function read<T>(fn: string, args: Record<string, unknown>): Promise<Result<T, ReadError>> {
  const outcome: RpcOutcome = await callFunction(fn, args);
  if (outcome.kind !== 'answer') return err(readError(outcome));
  // A bounded read refuses a bad limit with `{ ok: false }` (Task 875); it never reaches a list as data.
  if ((outcome.body as { ok?: unknown } | null)?.ok === false) return err({ kind: 'unconfirmed' });
  return ok(outcome.body as T);
}

async function rows<T>(
  table: string,
  columns: string,
  between?: Parameters<typeof query>[3],
): Promise<Result<T[], ReadError>> {
  const found = await (between ? query<T>(table, columns, {}, between) : query<T>(table, columns));
  return found.ok ? found : err(readError(found.error));
}

type RawEquipment = Omit<Equipment, 'barMass' | 'collarMass' | 'platePairs'> & {
  barMass: string | null;
  collarMass: string | null;
  platePairs: { mass: string; pairs: number }[];
};
const toEquipment = (e: RawEquipment): Equipment => ({
  ...e,
  barMass: e.barMass === null ? null : canonical(e.barMass),
  collarMass: e.collarMass === null ? null : canonical(e.collarMass),
  platePairs: e.platePairs.map((p): PlatePair => ({ mass: canonical(p.mass), pairs: p.pairs })),
});

export const backendServer: StrengthServer = {
  // The owner-only view: the table also holds the exercise names of readable clients (D-433, WP-059).
  // Paged: an account's exercise list has no bound (imports add to it).
  async listExercises() {
    const found = await queryAll<Exercise>(
      'strength_my_exercises',
      'id,name,revision,equipmentNeeded:equipment_needed,catalogExerciseId:catalog_exercise_id',
      'id',
    );
    return found.ok ? found : err(readError(found.error));
  },
  async createExercise(nameText, opts, catalogExerciseId) {
    // Left out when absent, so a typed name is sent as before.
    const args = catalogExerciseId ? { p_catalog_exercise_id: catalogExerciseId } : {};
    return runCommand(CREATE, { p_name: nameText, ...args }, opts);
  },
  async renameExercise({ exerciseId, baseRevision, name: newName }, opts) {
    return runCommand(RENAME, { p_exercise_id: exerciseId, p_base_revision: baseRevision, p_name: newName }, opts);
  },
  async finishSession(payload, opts) {
    return runCommand(FINISH, { p_session: payload }, opts);
  },
  async resumeSet(exerciseId) {
    const found = await read<(Omit<ResumeSource, 'loadValue'> & { loadValue: string }) | null>('strength_resume_set', {
      p_exercise_id: exerciseId,
    });
    return found.ok && found.value
      ? ok({ ...found.value, loadValue: canonical(found.value.loadValue) })
      : found.ok
        ? ok(null)
        : found;
  },
  async listSessions(from, to, limit) {
    const args = limit === undefined ? { p_from: from, p_to: to } : { p_from: from, p_to: to, p_limit: limit };
    const found = await read<RawSession[]>('strength_list_sessions', args);
    return found.ok ? ok(found.value.map(toSession)) : found;
  },
  async listExerciseSessions(exerciseId, limit) {
    const found = await read<RawSession[]>('strength_list_exercise_sessions', {
      p_exercise_id: exerciseId,
      p_limit: limit ?? null,
    });
    return found.ok ? ok(found.value.map(toSession)) : found;
  },
  async listRecentRecords(count) {
    const found = await read<({ exerciseId: Uuid } & RecentRecord['best'])[]>('strength_recent_records', {
      p_count: count,
    });
    return found.ok
      ? ok(
          found.value.map(({ exerciseId, ...best }) => ({
            id: exerciseId,
            best: { ...best, loadValue: canonical(best.loadValue) },
          })),
        )
      : found;
  },
  async getSession(id) {
    const found = await read<RawSession | null>('strength_get_session', { p_session_id: id });
    if (!found.ok) return found;
    return found.value ? ok(toSession(found.value)) : err({ kind: 'not_found' });
  },
  async reviseSession({ sessionId, baseRevision, sessionDate, sets }, opts) {
    const done = await runCommand<RawSession, StrengthError>(
      REVISE,
      { p_session_id: sessionId, p_base_revision: baseRevision, p_session: { sessionDate, sets } },
      { ...opts, overwrites: overwrites('session', sessionId) },
    );
    if (done.ok) return ok(toSession(done.value));
    // The stale answer carries the current session in the same form as every other read.
    const { error } = done;
    return error.kind === 'stale_revision' && 'current' in error
      ? err({ ...error, current: toSession(error.current as RawSession) } as typeof error)
      : done;
  },
  async setSessionDeleted({ sessionId, baseRevision, deleted }, opts) {
    const done = await runCommand<RawSession | DeletedSession, StrengthError>(
      SET_DELETED,
      { p_session_id: sessionId, p_base_revision: baseRevision, p_deleted: deleted },
      opts,
    );
    if (!done.ok) return done;
    return ok('sets' in done.value ? toSession(done.value) : done.value);
  },
  async reassignSets({ setIds, exerciseId }, opts) {
    return runCommand<ReassignAnswer, StrengthError>(REASSIGN, { p_set_ids: setIds, p_exercise_id: exerciseId }, opts);
  },
  calendarDays: (month) =>
    rows<CalendarDay>('strength_calendar_days', 'date:session_date,sessionCount:session_count', {
      column: 'session_date',
      from: `${month}-01`,
      to: lastDayOf(month),
    }),
  restTimers: () =>
    rows<RestTimer>('strength_rest_timers', 'exerciseId:exercise_id,enabled,durationSeconds:duration_seconds,revision'),
  async setRestTimer({ exerciseId, baseRevision, enabled, durationSeconds }, opts) {
    return runCommand(
      SET_TIMER,
      {
        p_exercise_id: exerciseId,
        p_base_revision: baseRevision,
        p_enabled: enabled,
        p_duration_seconds: durationSeconds,
      },
      { ...opts, overwrites: overwrites('rest_timer', exerciseId) },
    );
  },
  async equipment() {
    const found = await rows<RawEquipment>(
      'strength_equipment',
      'unit,barMass:bar_mass::text,collarsCounted:collars_counted,collarMass:collar_mass::text,platePairs:plate_pairs,revision',
    );
    if (!found.ok) return found;
    const first = found.value[0];
    return ok(first ? toEquipment(first) : null);
  },
  async saveEquipment({ baseRevision, equipment }, opts) {
    const done = await runCommand<RawEquipment, StrengthError>(
      SAVE_EQUIPMENT,
      { p_base_revision: baseRevision, p_equipment: equipment },
      { ...opts, overwrites: overwrites('equipment') },
    );
    return done.ok ? ok(toEquipment(done.value)) : done;
  },
  reminders: () =>
    rows<Reminder>('strength_exercise_reminders', 'exerciseId:exercise_id,body,revision,deletedAt:deleted_at'),
  async saveReminder({ exerciseId, baseRevision, body }, opts) {
    return runCommand(
      SAVE_REMINDER,
      { p_exercise_id: exerciseId, p_base_revision: baseRevision, p_body: body },
      { ...opts, overwrites: overwrites('reminder', exerciseId) },
    );
  },
  async setReminderDeleted({ exerciseId, baseRevision, deleted }, opts) {
    return runCommand(
      SET_REMINDER_DELETED,
      { p_exercise_id: exerciseId, p_base_revision: baseRevision, p_deleted: deleted },
      opts,
    );
  },
};

/**
 * Equipment tags of places and exercises (Task 768, C-ST-46, C-ST-47). Owner only; no tag list is seeded (Question 18).
 * Tags are stored trimmed, NFC-normalized and lower-case by the function, so they compare exactly.
 */
export type EquipmentTagServer = {
  locations(): Promise<Result<StrengthLocation[], ReadError>>;
  /** C-ST-35: an existing name answers the existing place with `created: false`. */
  createLocation(
    name: string,
    opts: CommandOptions,
  ): StrengthCommandResult<{ location: Pick<StrengthLocation, 'id' | 'name' | 'revision'>; created: boolean }>;
  setLocationEquipment(
    input: { locationId: Uuid; baseRevision: number; tags: string[] },
    opts: CommandOptions,
  ): StrengthCommandResult<StrengthLocation>;
  renameLocation(
    input: { locationId: Uuid; baseRevision: number; name: string },
    opts: CommandOptions,
  ): StrengthCommandResult<StrengthLocation>;
  /** Also removes the equipment profile saved for the place. */
  deleteLocation(
    input: { locationId: Uuid; baseRevision: number },
    opts: CommandOptions,
  ): StrengthCommandResult<{ id: Uuid }>;
  setExerciseEquipment(
    input: { exerciseId: Uuid; baseRevision: number; tags: string[] },
    opts: CommandOptions,
  ): StrengthCommandResult<Required<Exercise>>;
};

export const backendEquipmentTags: EquipmentTagServer = {
  locations: () => rows<StrengthLocation>('strength_locations', 'id,name,revision,equipmentTags:equipment_tags'),
  async createLocation(name, opts) {
    return runCommand(CREATE_LOCATION, { p_name: name }, opts);
  },
  async setLocationEquipment({ locationId, baseRevision, tags }, opts) {
    return runCommand(
      SET_LOCATION_EQUIPMENT,
      { p_location_id: locationId, p_base_revision: baseRevision, p_tags: tags },
      opts,
    );
  },
  async renameLocation({ locationId, baseRevision, name }, opts) {
    return runCommand(
      RENAME_LOCATION,
      { p_location_id: locationId, p_base_revision: baseRevision, p_name: name },
      opts,
    );
  },
  async deleteLocation({ locationId, baseRevision }, opts) {
    return runCommand(DELETE_LOCATION, { p_location_id: locationId, p_base_revision: baseRevision }, opts);
  },
  async setExerciseEquipment({ exerciseId, baseRevision, tags }, opts) {
    return runCommand(
      SET_EXERCISE_EQUIPMENT,
      { p_exercise_id: exerciseId, p_base_revision: baseRevision, p_tags: tags },
      opts,
    );
  },
};
