// coaching week tags (Task 342 over Task 341; PF-131): the trainer's tag for one client's week. The read is the table
// `coaching_week_tags` under its row-level policy (accepted relationship and a current workouts or nutrition grant,
// decided in the database, ADR-009); the two commands are C-CH-16 and C-CH-17. Kept apart from `CoachingData` so the
// existing screens and their fakes are unchanged; the client list takes it as a prop.
import {
  query,
  runCommand,
  type CommandError,
  type RunOptions,
  type ReadError as BackendReadError,
  readError,
  overwrites,
} from '@reps/backend';
import type { Denied, Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';

export type WeekTag = { relationshipId: Uuid; weekStart: CivilDate; tag: string; setAt: Instant };
export type WeekTagError = Denied | Invalid<'weekStart' | 'tag'>;
export type WeekTagReadError = BackendReadError;
type Opts = Pick<RunOptions, 'operationId' | 'accountId'>;

export interface CoachingWeekTags {
  /** The tags the trainer set for the week that starts on this Monday (D-334); another week's rows are never returned. */
  listWeekTags(weekStart: CivilDate): Promise<Result<WeekTag[], WeekTagReadError>>;
  /** C-CH-16: a new tag replaces the week's tag. */
  setWeekTag(
    input: { relationshipId: Uuid; weekStart: CivilDate; tag: string },
    opts: Opts,
  ): Promise<Result<WeekTag, CommandError<WeekTagError>>>;
  /** C-CH-17. */
  clearWeekTag(
    input: { relationshipId: Uuid; weekStart: CivilDate },
    opts: Opts,
  ): Promise<Result<{ relationshipId: Uuid; weekStart: CivilDate }, CommandError<WeekTagError>>>;
}

const COLUMNS = 'relationshipId:relationship_id,weekStart:week_start,tag,setAt:set_at';

export const coachingWeekTags: CoachingWeekTags = {
  async listWeekTags(weekStart) {
    const rows = await query<WeekTag>('coaching_week_tags', COLUMNS, { week_start: weekStart });
    if (!rows.ok) return err(readError(rows.error));
    return ok(rows.value.filter((row) => row.weekStart === weekStart));
  },
  setWeekTag: (input, opts) =>
    runCommand<WeekTag, WeekTagError>(
      'coaching_set_week_tag',
      { p_relationship_id: input.relationshipId, p_week_start: input.weekStart, p_tag: input.tag },
      { ...opts, overwrites: overwrites('week_tag', input.relationshipId, input.weekStart) },
    ),
  clearWeekTag: (input, opts) =>
    runCommand<{ relationshipId: Uuid; weekStart: CivilDate }, WeekTagError>(
      'coaching_clear_week_tag',
      { p_relationship_id: input.relationshipId, p_week_start: input.weekStart },
      { ...opts, overwrites: overwrites('week_tag', input.relationshipId, input.weekStart) },
    ),
};
