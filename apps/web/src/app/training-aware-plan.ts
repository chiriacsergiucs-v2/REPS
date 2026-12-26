// Task 318 (F-110): the app-level composition of the training week (strength) and the meal plan generator (food). Each
// domain is reached only through its index (EN-3); food imports no strength code and no SQL crosses the two. The schedule
// is only read. Overrides are not applied: no rule says what a moved, skipped, retimed or changed session does to the day
// type of a plan, so the weekly rules are used and the client can change a day on the screen.
import { ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import type { TrainingWeek } from '../domains/food/index.ts';
import type { ScheduleReadError, ScheduleServer } from '../domains/strength/index.ts';

/** The day type of each weekday that has a rule; a week without any is empty, and no day is assumed to be rest. */
export async function readTrainingWeek(
  server: Pick<ScheduleServer, 'readWeekSchedule'>,
  weekStart: CivilDate,
): Promise<Result<TrainingWeek, ScheduleReadError>> {
  const read = await server.readWeekSchedule(weekStart);
  if (!read.ok) return read;
  const week: TrainingWeek = {};
  for (const day of read.value.days) week[day.weekday] = day.dayType;
  return ok(week);
}
