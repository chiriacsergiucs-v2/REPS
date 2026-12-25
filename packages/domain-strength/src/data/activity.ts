// strength activity data adapter (Task 87, was PT-012; PF-034; ADR-030; C-ST-30..C-ST-33). The only code that reaches
// the backend for activity entries, through the one network door (EN-5, ADR-016). Owner-only: there is no trainer path
// (ADR-030 Decision 2). Writes are one command each through `runCommand` (C-PL-01): the caller passes the operation
// id, a retry passes the same id and the same input (BR-019, AC 1), and an answer that never arrived stays
// `unconfirmed`, never success (AC 2). A stale revision answers `stale_revision` with the current record (AC 3,
// BR-020). The distance comes back as numeric text and is turned into a canonical decimal (D-408).
import { callFunction, readError } from '@reps/backend';
import { runCommand, type CommandError, type CommandName, overwrites } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import type { ActivityEntry, ActivityError, ActivityInput } from '../model/types.ts';
import { canonicalDecimal as canonical } from '@reps/shared/decimal';
import { type CommandOptions, type ReadError } from './server.ts';

/** What a delete answers without a current health consent (ADR-044): the record is left out. */
export type DeletedActivity = Pick<ActivityEntry, 'id' | 'deletedAt' | 'revision'>;

export interface ActivityServer {
  /** C-ST-30: a new entry; a retry with the same operation id returns the first result. */
  logActivity(input: ActivityInput, opts: CommandOptions): Promise<Result<ActivityEntry, CommandError<ActivityError>>>;
  /** C-ST-31: all fields replaced under the base revision. */
  reviseActivity(
    input: { activityId: Uuid; baseRevision: number; entry: ActivityInput },
    opts: CommandOptions,
  ): Promise<Result<ActivityEntry, CommandError<ActivityError>>>;
  /** C-ST-32: soft delete (`deleted: true`) or Undo (`deleted: false`). */
  setActivityDeleted(
    input: { activityId: Uuid; baseRevision: number; deleted: boolean },
    opts: CommandOptions,
  ): Promise<Result<ActivityEntry | DeletedActivity, CommandError<ActivityError>>>;
  /**
   * C-ST-33: the owner's live entries between two civil dates, newest first. Both ends are required (A7-11): the
   * function answers every set of its entries as one value, so a caller always asks for a range, never the history.
   */
  listActivities(from: CivilDate, to: CivilDate): Promise<Result<ActivityEntry[], ReadError>>;
}

const LOG: CommandName = 'strength_log_activity';
const REVISE: CommandName = 'strength_revise_activity';
const SET_DELETED: CommandName = 'strength_set_activity_deleted';

type RawActivity = Omit<ActivityEntry, 'distanceM'> & { distanceM: string | null };

export function toActivity(raw: RawActivity): ActivityEntry {
  return { ...raw, distanceM: raw.distanceM === null ? null : canonical(raw.distanceM) };
}

/** The entry as the server reads it: the distance as exact text, nothing else changed. */
const wire = (entry: ActivityInput): Record<string, unknown> => ({ ...entry });

async function convert(
  done: Promise<Result<RawActivity, CommandError<ActivityError>>>,
): Promise<Result<ActivityEntry, CommandError<ActivityError>>> {
  const answer = await done;
  return answer.ok ? ok(toActivity(answer.value)) : answer;
}

export const backendActivityServer: ActivityServer = {
  logActivity: (input, opts) => convert(runCommand<RawActivity, ActivityError>(LOG, { p_entry: wire(input) }, opts)),
  reviseActivity: ({ activityId, baseRevision, entry }, opts) =>
    convert(
      runCommand<RawActivity, ActivityError>(
        REVISE,
        { p_activity_id: activityId, p_base_revision: baseRevision, p_entry: wire(entry) },
        { ...opts, overwrites: overwrites('activity', activityId) },
      ),
    ),
  async setActivityDeleted({ activityId, baseRevision, deleted }, opts) {
    const done = await runCommand<RawActivity | DeletedActivity, ActivityError>(
      SET_DELETED,
      { p_activity_id: activityId, p_base_revision: baseRevision, p_deleted: deleted },
      opts,
    );
    if (!done.ok) return done;
    return ok('distanceM' in done.value ? toActivity(done.value) : done.value);
  },
  async listActivities(from, to) {
    // A read-only invoker function: row-level security returns the owner's rows only (ADR-009).
    const outcome = await callFunction('strength_list_activities', { p_from: from, p_to: to });
    return outcome.kind === 'answer' ? ok((outcome.body as RawActivity[]).map(toActivity)) : err(readError(outcome));
  },
};
