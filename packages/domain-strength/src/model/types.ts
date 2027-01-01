// strength types (contracts.md §2.5; F-007, F-008, F-018, F-019, F-045, F-048, F-051, F-056). Decimals are canonical
// strings (D-408); dates are civil dates (D-307); ids are device-generated UUIDs (D-401).
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

export type LoadUnit = 'kg' | 'lb';
export const LOAD_UNITS: ReadonlyArray<LoadUnit> = ['kg', 'lb'];

export type Exercise = {
  id: Uuid;
  name: string;
  revision: number;
  /** Equipment tags the exercise needs (Task 768, C-ST-47); free text stored trimmed and lower-case; absent or empty = none. */
  equipmentNeeded?: string[];
  /** The catalog row the exercise was picked from (C-ST-52); null or absent for a typed one. */
  catalogExerciseId?: Uuid | null;
};
/** A place of the owner with its equipment tags (Task 768, C-ST-46). */
export type StrengthLocation = { id: Uuid; name: string; revision: number; equipmentTags: string[] };
export type SetInput = {
  id: Uuid;
  exerciseId: Uuid;
  position: number;
  loadValue: Decimal;
  loadUnit: LoadUnit;
  reps: number;
  /** Perceived effort, RPE: a whole number from 1 to 10 (Question 114); absent = no rating, never 0 (Task 241). */
  effort?: number;
};
/**
 * A set as the owner reads it. `groupId` and `isWarmup` come with the owner reads of Task 237 (migration 20261224010000);
 * absent means no group and not a warm-up (a null group id from the server is read as absent, `toSession`).
 */
export type PerformedSet = SetInput & SetExtras & { exerciseName: string; excludedFromComparison: boolean };
export type WorkoutSession = {
  id: Uuid;
  clientId: AccountId;
  sessionDate: CivilDate;
  source: 'logged' | 'imported';
  confirmedAt: Instant;
  revision: number;
  deletedAt: Instant | null;
  sets: PerformedSet[];
  /** Null or absent: unknown (imports, and sessions finished before they were recorded). */
  durationSeconds?: number | null;
  routineId?: Uuid | null;
  routineName?: string | null;
};
/**
 * Optional per-set labels kept in the draft (Tasks 236, 239; ADR-010 revision 2026-12-17): `groupId` joins sets of a
 * superset, `isWarmup` marks a warm-up. A key is absent when unset, so a draft saved before these fields reads back as is.
 */
export type SetExtras = { groupId?: Uuid; isWarmup?: boolean };
export type DraftSet = SetInput & SetExtras & { exerciseName: string; savedAt: Instant };
/** One planned exercise of the routine a workout follows (F-010): a copy taken at the start, kept on the device. */
export type PlannedLine = {
  exerciseId: Uuid;
  exerciseName: string;
  targetSets: number;
  repsLow: number;
  repsHigh: number;
  /** A hold: the range is seconds, not repetitions. */
  hold?: boolean;
};
export type DraftRoutine = { id: Uuid; name: string; lines: PlannedLine[] };
export type RestTimerRun = { exerciseId: Uuid; startedAt: Instant; durationSeconds: number };
export type WorkoutDraft = {
  accountId: AccountId;
  schemaVersion: 1;
  sessionId: Uuid;
  sessionDate: CivilDate;
  entryZone: IanaZone;
  startedAt: Instant;
  status: 'in_progress' | 'unconfirmed';
  finishOperationId: OperationId | null;
  sets: DraftSet[];
  restTimerRun: RestTimerRun | null;
  /** The routine the workout follows; absent for a free workout. */
  routine?: DraftRoutine;
  /** When the finish was first sent: a retry records the same duration. */
  finishedAt?: Instant;
};
export type SetField = 'loadValue' | 'loadUnit' | 'reps' | 'effort' | 'exerciseId' | 'sets' | 'sessionDate' | 'name';
/** D-426: the session id is confirmed under another operation id. */
export type AlreadyConfirmed = { kind: 'already_confirmed'; sessionId: Uuid; revision: number };
export type StrengthError =
  | Invalid<SetField | 'baseRevision' | 'setIds' | 'exerciseId'>
  | NotFound
  | StaleRevision<WorkoutSession>
  | AlreadyConfirmed
  | CommonCommandError;
export type DraftError =
  | { kind: 'session_active'; draft: WorkoutDraft }
  | { kind: 'unreadable'; raw: unknown }
  | { kind: 'storage_unavailable' }
  /** No secure random source for the session id (Task 748): nothing was started or stored. */
  | { kind: 'id_unavailable' };
export type ResumePrefill = {
  loadValue: Decimal;
  loadUnit: LoadUnit;
  reps: number;
  from: { kind: 'this_session' } | { kind: 'previous_session'; sessionDate: CivilDate };
} | null;
/** Part (b) of BR-016 as the server answers it (C-ST-11, `strength_resume_set`). */
export type ResumeSource = {
  sessionId: Uuid;
  sessionDate: CivilDate;
  loadValue: Decimal;
  loadUnit: LoadUnit;
  reps: number;
};
export type RestTimer = { exerciseId: Uuid; enabled: boolean; durationSeconds: number | null; revision: number };
export type PlatePair = { mass: Decimal; pairs: number };
export type Equipment = {
  unit: LoadUnit;
  /** Null: only the unit is set, with no plate pairs. */
  barMass: Decimal | null;
  collarsCounted: boolean;
  collarMass: Decimal | null;
  platePairs: PlatePair[];
  revision: number;
};
export type PlateResult =
  | { kind: 'plates'; perSide: { mass: Decimal; count: number }[] }
  | { kind: 'bar_only' }
  | { kind: 'cannot_be_assembled'; below: Decimal | null; above: Decimal | null }
  | { kind: 'below_bar' };
export type PlateError = Invalid<'unit' | 'barMass' | 'collarMass' | 'platePairs' | 'target'>;
export type Reminder = { exerciseId: Uuid; body: string; revision: number; deletedAt: Instant | null };
/** F-055 (ADR-029, D-497): computed on read from a set, never stored and never replacing the raw set. */
export type OneRepMaxEstimate = { value: Decimal; unit: LoadUnit; model: 'epley'; version: 1 };
/** F-096 (ADR-029, D-495): where a record was reached. */
export type RecordSource = { sessionId: Uuid; sessionDate: CivilDate };
/**
 * F-096 (ADR-029, D-495, D-499, D-503): the three records of one exercise, computed on read and never stored.
 * `newRecordSetIds` holds the sets that beat an earlier set in load or in estimate; a first set and a tie carry none.
 */
export type ExerciseRecords = {
  exerciseId: Uuid;
  heaviest: (RecordSource & { setId: Uuid; loadValue: Decimal; loadUnit: LoadUnit }) | null;
  bestVolume: (RecordSource & { volumeKgReps: Decimal }) | null;
  bestEstimate: (RecordSource & { setId: Uuid; estimate: OneRepMaxEstimate }) | null;
  newRecordSetIds: ReadonlySet<Uuid>;
};
export type CalendarDay = { date: CivilDate; sessionCount: number };
/** F-097 (D-496): one point of the progress graph, the heaviest counted set of one confirmed session. Stored value and unit. */
export type ProgressPoint = RecordSource & { setId: Uuid; loadValue: Decimal; loadUnit: LoadUnit };

// Activity entries (PF-034; ADR-030, C-ST-30..C-ST-33, D-514): owner-only, apart from workout sessions (BR-042). No
// calorie estimate is stored or typed here (ADR-030 Decision 4).
export type ActivityInput = {
  activityDate: CivilDate;
  kind: string;
  durationSeconds: number | null;
  /** Metres as an exact decimal string (D-408). */
  distanceM: Decimal | null;
  steps: number | null;
  note: string | null;
};
export type ActivityEntry = ActivityInput & {
  id: Uuid;
  clientId: AccountId;
  revision: number;
  deletedAt: Instant | null;
};
export type ActivityField = 'activityDate' | 'kind' | 'durationSeconds' | 'distanceM' | 'steps' | 'note' | 'measures';
/** Codes: `not_a_date`, `required`, `too_long`, `negative`, `invalid` (as `private.strength_activity_invalid`). */
export type ActivityProblem = Invalid<ActivityField>;
export type ActivityError =
  | ActivityProblem
  | Invalid<'baseRevision' | 'operationId' | 'deleted'>
  | NotFound
  | StaleRevision<ActivityEntry>
  | CommonCommandError;
