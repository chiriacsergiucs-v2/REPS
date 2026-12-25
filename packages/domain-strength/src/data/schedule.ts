// strength schedule data adapter (Task 157, PT-218; PF-037; C-ST-43, C-ST-44, C-ST-45 over Task 156). The only code that
// reaches the backend for the schedule, through the one network door (EN-5, ADR-016). Owner-only: there is no trainer
// path (ADR-034 revision 2026-12-20). Writes are one command each through `runCommand` (C-PL-01): the caller passes the
// operation id and a retry passes the same id and the same input, so the retry is one operation (BR-019); an answer that
// never arrived stays `unconfirmed`, never success. A stale revision answers `stale_revision` with the current row
// (BR-020). The read is one function call; a week with no rows is two empty lists. No screen, no food.
import { callFunction, readError, runCommand, type CommandError, type CommandName, overwrites } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type {
  ScheduleDay,
  ScheduleDayInput,
  ScheduleError,
  ScheduleOverride,
  ScheduleOverrideInput,
  WeekSchedule,
} from '../model/schedule.ts';
import type { CommandOptions, ReadError } from './server.ts';

export type ScheduleReadError = ReadError | { kind: 'invalid'; field: 'weekStart'; code: string };

export interface ScheduleServer {
  /** C-ST-43: the rule of a weekday; `baseRevision` is that of the weekday's row (0 = none yet). */
  saveScheduleDay(
    input: { day: ScheduleDayInput; baseRevision: number },
    opts: CommandOptions,
  ): Promise<Result<ScheduleDay, CommandError<ScheduleError>>>;
  /** C-ST-44: the change of a date and action; `baseRevision` is that of its row (0 = none yet). */
  setScheduleOverride(
    input: { override: ScheduleOverrideInput; baseRevision: number },
    opts: CommandOptions,
  ): Promise<Result<ScheduleOverride, CommandError<ScheduleError>>>;
  /** Removes the change of a date and action; `not_found` when there is none. */
  removeScheduleOverride(
    input: { override: Pick<ScheduleOverrideInput, 'date' | 'action'>; baseRevision: number },
    opts: CommandOptions,
  ): Promise<Result<Pick<ScheduleOverride, 'date' | 'action'>, CommandError<ScheduleError>>>;
  /** C-ST-45: the days and the overrides of the week that starts on this Monday. */
  readWeekSchedule(weekStart: CivilDate): Promise<Result<WeekSchedule, ScheduleReadError>>;
}

const SAVE_DAY: CommandName = 'strength_save_schedule_day';
const SET_OVERRIDE: CommandName = 'strength_set_schedule_override';
const REMOVE_OVERRIDE: CommandName = 'strength_remove_schedule_override';

type Body = { ok: true; value: WeekSchedule } | { ok: false; error: { kind: string; field?: string; code?: string } };

export const backendScheduleServer: ScheduleServer = {
  async saveScheduleDay({ day, baseRevision }, opts) {
    const answer = await runCommand<{ day: ScheduleDay }, ScheduleError>(
      SAVE_DAY,
      { p_base_revision: baseRevision, p_day: { ...day } },
      { ...opts, overwrites: overwrites('schedule_day', day.weekday) },
    );
    return answer.ok ? ok(answer.value.day) : answer;
  },
  async setScheduleOverride({ override, baseRevision }, opts) {
    const answer = await runCommand<{ override: ScheduleOverride }, ScheduleError>(
      SET_OVERRIDE,
      { p_base_revision: baseRevision, p_override: { ...override } },
      { ...opts, overwrites: overwrites('override', override.date, override.action) },
    );
    return answer.ok ? ok(answer.value.override) : answer;
  },
  async removeScheduleOverride({ override, baseRevision }, opts) {
    return runCommand<Pick<ScheduleOverride, 'date' | 'action'>, ScheduleError>(
      REMOVE_OVERRIDE,
      { p_base_revision: baseRevision, p_override: { date: override.date, action: override.action } },
      { ...opts, overwrites: overwrites('override', override.date, override.action) },
    );
  },
  async readWeekSchedule(weekStart) {
    const outcome = await callFunction('strength_get_week_schedule', { p_week_start: weekStart });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as Body;
    if (body.ok) return ok(body.value);
    if (body.error.kind === 'invalid' && body.error.field === 'weekStart') {
      return err({ kind: 'invalid', field: 'weekStart', code: body.error.code ?? 'required' });
    }
    return err(body.error.kind === 'unauthenticated' ? { kind: 'unauthenticated' } : { kind: 'unconfirmed' });
  },
};
