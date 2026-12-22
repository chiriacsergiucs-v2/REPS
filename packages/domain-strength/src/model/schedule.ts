// Training schedule model (Task 157, PT-218; PF-037 training schedule inputs and in-week overrides, F-108; contracts C-ST-43,
// C-ST-44, C-ST-45, ADR-034 decisions 4 and 10). A client's week rules say what each weekday is (hard, easy or rest, with an
// optional planned routine); an override changes one date (move, skip, retime or intensity). Dates are civil dates and the
// week starts on Monday as the calendar does (BR-042, D-334); no zone is involved (ADR-013). Nothing is clamped (QG-15). An
// override on a date whose weekday has no training session is a typed refusal. Out: no screen, and no reference to food:
// this domain imports no food code (EN-3). Pure: imports only the kernel (EN-4).
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, parseCivilDate, type CivilDate } from '@reps/shared/time';

export const DAY_TYPES = ['hard', 'easy', 'rest'] as const;
export type DayType = (typeof DAY_TYPES)[number];
export const OVERRIDE_ACTIONS = ['move', 'skip', 'retime', 'intensity'] as const;
export type OverrideAction = (typeof OVERRIDE_ACTIONS)[number];
/** Monday = 1 .. Sunday = 7. */
export type ScheduleWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The rule of one weekday as the server stores it. */
export type ScheduleDay = {
  weekday: ScheduleWeekday;
  dayType: DayType;
  plannedRoutineId: Uuid | null;
  revision: number;
};
/** The change of one date. `detail` is a JSON object the screen task fixes (no payload is recorded by the owner). */
export type ScheduleOverride = {
  date: CivilDate;
  action: OverrideAction;
  detail: Record<string, unknown> | null;
  revision: number;
};
/** C-ST-45: the caller's days and the overrides dated inside the week that starts on `weekStart`. */
export type WeekSchedule = { weekStart: CivilDate; days: ScheduleDay[]; overrides: ScheduleOverride[] };

export type ScheduleDayInput = { weekday: ScheduleWeekday; dayType: DayType; plannedRoutineId?: Uuid | null };
export type ScheduleOverrideInput = {
  date: CivilDate;
  action: OverrideAction;
  detail?: Record<string, unknown> | null;
};

export type ScheduleField =
  'weekday' | 'dayType' | 'plannedRoutineId' | 'date' | 'action' | 'detail' | 'weekStart' | 'baseRevision';
/** Codes: `required`, `out_of_range`, `invalid`, `not_monday` (the server's), and `no_session` (the model's, see below). */
export type ScheduleError =
  Invalid<ScheduleField> | NotFound | StaleRevision<ScheduleDay | ScheduleOverride | null> | CommonCommandError;

/** The copy key of a schedule error, or null for a common command error the screen words itself. */
export function scheduleProblemKey(error: { kind: string; field?: string; code?: string }) {
  switch (error.kind) {
    case 'invalid':
      if (error.code === 'no_session') return 'schedule.error.noSession';
      switch (error.field) {
        case 'weekday':
          return 'schedule.error.weekday';
        case 'dayType':
          return 'schedule.error.dayType';
        case 'date':
          return 'schedule.error.date';
        case 'action':
          return 'schedule.error.action';
        case 'detail':
          return 'schedule.error.detail';
        default:
          return 'error.generic';
      }
    case 'stale_revision':
      return 'schedule.error.stale';
    case 'operation_conflict':
      return 'schedule.error.conflict';
    default:
      return null;
  }
}

/** The ISO weekday of a civil date, Monday = 1 .. Sunday = 7. */
export function weekdayOfDate(date: CivilDate): ScheduleWeekday {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as ScheduleWeekday;
}

/** The Monday of the week that holds a civil date. */
export function weekStartOfDate(date: CivilDate): CivilDate {
  return addDays(date, 1 - weekdayOfDate(date));
}

/** The seven dates of the week that starts on `weekStart`, Monday first. */
export function weekDates(weekStart: CivilDate): CivilDate[] {
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(weekStart, offset));
}

/** One date of the week view: its rule (null when the weekday has no rule yet) and the overrides dated on it. */
export type WeekViewDay = {
  date: CivilDate;
  weekday: ScheduleWeekday;
  day: ScheduleDay | null;
  overrides: ScheduleOverride[];
};

/** The week as seven dates, Monday first. A weekday with no rule has `day: null`, never a default (C-ST-45). */
export function weekView(schedule: WeekSchedule): WeekViewDay[] {
  return weekDates(schedule.weekStart).map((date) => {
    const weekday = weekdayOfDate(date);
    return {
      date,
      weekday,
      day: schedule.days.find((d) => d.weekday === weekday) ?? null,
      overrides: schedule.overrides.filter((o) => o.date === date),
    };
  });
}

const invalid = (field: ScheduleField, code: string): Invalid<ScheduleField> => ({ kind: 'invalid', field, code });

/** C-ST-43 input check, as the server runs it (T-217): a weekday outside 1 to 7 or an unknown day type is refused. */
export function validateScheduleDay(raw: {
  weekday: number | null;
  dayType: string | null;
  plannedRoutineId?: string | null;
}): Result<ScheduleDayInput, Invalid<ScheduleField>> {
  if (raw.weekday === null) return err(invalid('weekday', 'required'));
  if (!Number.isInteger(raw.weekday) || raw.weekday < 1 || raw.weekday > 7)
    return err(invalid('weekday', 'out_of_range'));
  if (raw.dayType === null || raw.dayType === '') return err(invalid('dayType', 'required'));
  const dayType = DAY_TYPES.find((t) => t === raw.dayType);
  if (!dayType) return err(invalid('dayType', 'invalid'));
  const routine = raw.plannedRoutineId ?? null;
  return ok({
    weekday: raw.weekday as ScheduleWeekday,
    dayType,
    ...(routine === null ? {} : { plannedRoutineId: routine as Uuid }),
  });
}

/**
 * C-ST-44 input check against the week rules. The date must be a civil date and the action one of the four. A date whose
 * weekday has no rule has no schedule to change, so an override on it is refused as `no_session` on the field `date`:
 * nothing is invented to hold it. A rest day is allowed (a session may be moved onto it). (Reading of Task 157 acceptance 2 "an override with a missing session";
 * the server accepts any date, this model is the stricter check before the call.)
 */
export function validateScheduleOverride(
  raw: { date: string | null; action: string | null; detail?: Record<string, unknown> | null },
  days: ReadonlyArray<Pick<ScheduleDay, 'weekday'>>,
): Result<ScheduleOverrideInput, Invalid<ScheduleField>> {
  if (raw.date === null || raw.date === '') return err(invalid('date', 'required'));
  const parsed = parseCivilDate(raw.date);
  if (!parsed.ok) return err(invalid('date', 'invalid'));
  if (raw.action === null || raw.action === '') return err(invalid('action', 'required'));
  const action = OVERRIDE_ACTIONS.find((a) => a === raw.action);
  if (!action) return err(invalid('action', 'invalid'));
  const detail = raw.detail ?? null;
  if (detail !== null && (typeof detail !== 'object' || Array.isArray(detail)))
    return err(invalid('detail', 'invalid'));
  const rule = days.find((d) => d.weekday === weekdayOfDate(parsed.value));
  if (!rule) return err(invalid('date', 'no_session'));
  return ok({ date: parsed.value, action, ...(detail === null ? {} : { detail }) });
}
