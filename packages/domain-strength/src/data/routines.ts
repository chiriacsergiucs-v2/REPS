// Routine data adapter (Task 767, F-010, ADR-042). Owner-only: there is no trainer path. Writes are one command each
// through `runCommand` (C-PL-01): a retry passes the same operation id and input (BR-019).
import { callFunction, readError, runCommand, type CommandError, type CommandName, overwrites } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { KeepRoutineError, Routine, RoutineError, RoutineInput, RoutineLineInput } from '../model/routine.ts';
import type { CommandOptions, ReadError } from './server.ts';

export interface RoutineServer {
  /** The owner's routines, by day. */
  listRoutines(): Promise<Result<Routine[], ReadError>>;
  /**
   * Creates (`routineId` and `baseRevision` null) or replaces a routine. A change to a routine someone else wrote
   * answers a new personal copy.
   */
  saveRoutine(
    input: { routineId: Uuid | null; baseRevision: number | null; routine: RoutineInput },
    opts: CommandOptions,
  ): Promise<Result<Routine, CommandError<RoutineError>>>;
  deleteRoutine(
    input: { routineId: Uuid; baseRevision: number },
    opts: CommandOptions,
  ): Promise<Result<Pick<Routine, 'id' | 'revision'>, CommandError<RoutineError>>>;
  /**
   * Keeps the changes of a finished workout in the routine it followed (F-058, Task 339): `lines` replaces the routine's
   * lines. A routine someone else wrote answers `denied` and is not copied.
   */
  updateRoutineFromSession(
    input: { routineId: Uuid; baseRevision: number; sessionId: Uuid; lines: RoutineLineInput[] },
    opts: CommandOptions,
  ): Promise<Result<Pick<Routine, 'id' | 'revision'>, CommandError<KeepRoutineError>>>;
}

const SAVE: CommandName = 'strength_save_routine';
const DELETE_ALL: CommandName = 'strength_delete_all_routines';
const DELETE: CommandName = 'strength_delete_routine';
const KEEP: CommandName = 'strength_update_routine_from_session';

export const backendRoutineServer: RoutineServer = {
  async listRoutines() {
    // A read-only invoker function: row-level security returns the owner's rows only (ADR-009).
    const outcome = await callFunction('strength_list_routines', {});
    return outcome.kind === 'answer' ? ok(outcome.body as Routine[]) : err(readError(outcome));
  },
  saveRoutine: ({ routineId, baseRevision, routine }, opts) =>
    runCommand<Routine, RoutineError>(
      SAVE,
      { p_routine_id: routineId, p_base_revision: baseRevision, p_routine: { ...routine } },
      // A create names no target: two creates are two routines (P1-11).
      routineId === null ? opts : { ...opts, overwrites: overwrites('routine', routineId) },
    ),
  deleteRoutine: ({ routineId, baseRevision }, opts) =>
    runCommand<Pick<Routine, 'id' | 'revision'>, RoutineError>(
      DELETE,
      { p_routine_id: routineId, p_base_revision: baseRevision },
      opts,
    ),
  updateRoutineFromSession: ({ routineId, baseRevision, sessionId, lines }, opts) =>
    runCommand<Pick<Routine, 'id' | 'revision'>, KeepRoutineError>(
      KEEP,
      { p_routine_id: routineId, p_base_revision: baseRevision, p_session_id: sessionId, p_lines: lines },
      { ...opts, overwrites: overwrites('routine', routineId) },
    ),
};

/** Removes every routine for good; also after a consent withdrawal (ADR-028). */
export const deleteAllRoutines = (opts: CommandOptions) =>
  runCommand<{ removed: number }, RoutineError>(DELETE_ALL, {}, opts);
