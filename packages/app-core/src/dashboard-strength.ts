// The reads and view values of the strength widgets of the client home (F-098), once for the web and the Expo app
// (ADR-041).
import { exerciseRecords, type Exercise, type StrengthData, type WorkoutSession } from '@reps/domain-strength';
import { tWidgets } from '@reps/i18n/widgets';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { addDays, mondayOf, type CivilDate } from '@reps/shared/time';
import { exerciseIds, newestFirst, PERIODS, progressPoints, readRecentRecords } from './training-progress.ts';

export const exerciseName = (exercises: readonly Exercise[], id: Uuid): string =>
  exercises.find((e) => e.id === id)?.name ?? '';

/** F-018: "4 exerciții, 12 serii" of a session. */
export const sessionSummaryText = (session: WorkoutSession): string =>
  tWidgets('widgets.last.summary', {
    exercises: String(exerciseIds(session).length),
    sets: String(session.sets.length),
  });

/** F-045: the days the calendar widget covers, from Monday: the current week, or the last five weeks when large. */
export function calendarRange(today: CivilDate, large: boolean): { monday: CivilDate; from: CivilDate; to: CivilDate } {
  const monday = mondayOf(today);
  return { monday, from: large ? addDays(monday, -28) : monday, to: addDays(monday, 6) };
}

/** The sessions since `from` with the exercises; the first failed read is the answer. */
export async function readSessionsWithExercises(
  data: Pick<StrengthData, 'listSessions' | 'listExercises'>,
  from: CivilDate | null,
) {
  const [sessions, exercises] = await Promise.all([data.listSessions(from, null), data.listExercises()]);
  if (!sessions.ok) return err(sessions.error);
  if (!exercises.ok) return err(exercises.error);
  return ok({ sessions: sessions.value, exercises: exercises.value });
}

const RECORD_ROWS = 3;

/** F-096: the heaviest load of the three most recently trained exercises, with the exercises. */
export async function readRecordRows(
  data: Pick<StrengthData, 'listSessions' | 'listExerciseSessions' | 'listExercises'>,
) {
  const [records, exercises] = await Promise.all([readRecentRecords(data, RECORD_ROWS), data.listExercises()]);
  if (!records.ok) return err(records.error);
  if (!exercises.ok) return err(exercises.error);
  return ok({ rows: records.value, exercises: exercises.value });
}

/** F-097: the first day of the longest period the progress widget offers; it bounds the read. */
export const progressReadFrom = (today: CivilDate): CivilDate => addDays(today, -7 * Math.max(...PERIODS));

/** The exercises of the sessions, the most recently trained first. */
export const trainedExercises = (sessions: readonly WorkoutSession[]): Uuid[] => [
  ...new Set(newestFirst(sessions).flatMap(exerciseIds)),
];

/** The exercise's points since `from` in the unit of the newest one: only observations in the same unit are compared. */
export function comparableProgress(sessions: readonly WorkoutSession[], id: Uuid, from: CivilDate) {
  const points = progressPoints(sessions, id, from);
  const last = points[points.length - 1];
  // A unit symbol is data, not text.
  const unit: string = last?.unit ?? 'kg';
  return { unit, points: last ? points.filter((p) => p.unit === last.unit) : [] };
}

/** The first exercise of the newest session: what a fixed layout (ADR-053), which has no choice of its own, shows. */
export const latestExerciseId = (sessions: readonly WorkoutSession[]): Uuid | undefined =>
  sessions[0] ? exerciseIds(sessions[0])[0] : undefined;

/**
 * F-055: the exercise's sessions with the exercises. Task 782: only the sessions that hold the exercise, with its sets;
 * the best estimate needs no other set.
 */
export async function readExerciseEstimate(
  data: Pick<StrengthData, 'listExerciseSessions' | 'listExercises'>,
  id: Uuid,
) {
  const [sessions, exercises] = await Promise.all([data.listExerciseSessions(id), data.listExercises()]);
  if (!sessions.ok) return err(sessions.error);
  if (!exercises.ok) return err(exercises.error);
  return ok({
    name: exerciseName(exercises.value, id),
    best: exerciseRecords({ exerciseId: id, sessions: sessions.value }).bestEstimate,
  });
}

/** F-056: the account's own reminders that are not deleted, with the exercise names. */
export async function readReminderRows(data: Pick<StrengthData, 'reminders' | 'listExercises'>) {
  const [reminders, exercises] = await Promise.all([data.reminders(), data.listExercises()]);
  if (!reminders.ok) return err(reminders.error);
  if (!exercises.ok) return err(exercises.error);
  return ok(
    reminders.value
      .filter((r) => r.deletedAt === null)
      .map((r) => ({ exerciseId: r.exerciseId, name: exerciseName(exercises.value, r.exerciseId), body: r.body })),
  );
}

const NOTE_SESSIONS = 3;

/** F-022: the newest note of each of up to 3 sessions with unread trainer notes; the first failed read is the answer. */
export async function readRecentNotes<N, E>(data: {
  listUnreadNotes(): Promise<Result<{ sessionId: Uuid }[], E>>;
  listSessionNotes(input: { sessionId: Uuid }): Promise<Result<N[], E>>;
}): Promise<Result<{ sessionId: Uuid; note: N | undefined }[], E>> {
  const unread = await data.listUnreadNotes();
  if (!unread.ok) return err(unread.error);
  const rows = await Promise.all(
    unread.value.slice(0, NOTE_SESSIONS).map(async ({ sessionId }) => {
      const notes = await data.listSessionNotes({ sessionId });
      return notes.ok ? ok({ sessionId, note: notes.value[notes.value.length - 1] }) : notes;
    }),
  );
  const found: { sessionId: Uuid; note: N | undefined }[] = [];
  for (const row of rows) {
    if (!row.ok) return err(row.error);
    found.push(row.value);
  }
  return ok(found);
}
