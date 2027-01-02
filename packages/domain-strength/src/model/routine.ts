// Personal routines (F-010, Task 767, ADR-042). One routine entity: `ownerId` is whose it is, `authorId` who wrote it
// (the same for the athlete's own), `sourceRoutineId` the routine a personal copy was made from. The database validates
// and refuses; nothing is clamped (QG-15). Pure: imports only the kernel (EN-4).
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { ScheduleWeekday } from './schedule.ts';

export type RoutineLineInput = {
  exerciseId: Uuid;
  targetSets: number;
  repsLow: number;
  repsHigh: number;
  restSeconds: number | null;
  /** A hold (plank): `repsLow` and `repsHigh` are seconds. */
  hold?: boolean;
};
export type RoutineLine = RoutineLineInput & { exerciseName: string };

export type RoutineInput = {
  name: string;
  /** Monday = 1 .. Sunday = 7; null = no fixed day. */
  weekday: ScheduleWeekday | null;
  /** In the order they are done. */
  lines: RoutineLineInput[];
};

export type Routine = {
  id: Uuid;
  ownerId: Uuid;
  /** Null when the author's account no longer exists. */
  authorId: Uuid | null;
  sourceRoutineId: Uuid | null;
  name: string;
  weekday: ScheduleWeekday | null;
  revision: number;
  lines: RoutineLine[];
};

export type RoutineField =
  | 'name'
  | 'weekday'
  | 'lines'
  | 'exerciseId'
  | 'targetSets'
  | 'repsLow'
  | 'repsHigh'
  | 'restSeconds'
  | 'hold'
  | 'baseRevision';
export type RoutineError = Invalid<RoutineField> | NotFound | StaleRevision<Routine | null> | CommonCommandError;
/** The answers of `strength_update_routine_from_session`; `denied`: someone else wrote the routine. */
export type KeepRoutineError =
  Invalid<RoutineField | 'sessionId'> | NotFound | StaleRevision<null> | { kind: 'denied' };
