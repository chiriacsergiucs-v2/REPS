// The routine editor's form, shared by the web and the phone (F-010, Task 767): the typed draft, its row operations and
// the check before a save. The database checks the same bounds (strength_save_routine); nothing is clamped (QG-15).
import type { CommandError } from '@reps/backend';
import type { Exercise, Routine, RoutineError, RoutineInput, ScheduleWeekday } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { tRoutineEditor, type RoutineEditorKey } from '@reps/i18n/routine-editor';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import { baseCommandMessage } from './strength.ts';

const NAME_MAX = 2000;
const LINES_MAX = 100;
const SETS_MAX = 100;
const REPS_MAX = 1000;
const REST_MAX = 86400;

/** One exercise of the routine as typed; `key` stays with the row when it moves. */
export type RoutineRow = {
  key: string;
  exerciseId: Uuid;
  exerciseName: string;
  sets: string;
  low: string;
  high: string;
  rest: string;
  hold: boolean;
};
let rowCount = 0;
const newKey = (): string => `routine-row-${(rowCount += 1)}`;

/** `weekday` is '' for no fixed day, else '1' (Monday) to '7'. */
export type RoutineDraft = { name: string; weekday: string; rows: RoutineRow[] };

export function draftOf(routine: Routine | null): RoutineDraft {
  return {
    name: routine?.name ?? '',
    weekday: routine?.weekday ? String(routine.weekday) : '',
    rows: (routine?.lines ?? []).map((line) => ({
      key: newKey(),
      exerciseId: line.exerciseId,
      exerciseName: line.exerciseName,
      sets: String(line.targetSets),
      low: String(line.repsLow),
      high: String(line.repsHigh),
      rest: line.restSeconds === null ? '' : String(line.restSeconds),
      hold: line.hold === true,
    })),
  };
}

export const newRow = (exercise: Pick<Exercise, 'id' | 'name'>): RoutineRow => ({
  key: newKey(),
  exerciseId: exercise.id,
  exerciseName: exercise.name,
  sets: '',
  low: '',
  high: '',
  rest: '',
  hold: false,
});

export const addRow = (draft: RoutineDraft, row: RoutineRow): RoutineDraft => ({
  ...draft,
  rows: [...draft.rows, row],
});

export const removeRow = (draft: RoutineDraft, key: string): RoutineDraft => ({
  ...draft,
  rows: draft.rows.filter((row) => row.key !== key),
});

export const changeRow = (draft: RoutineDraft, key: string, change: Partial<RoutineRow>): RoutineDraft => ({
  ...draft,
  rows: draft.rows.map((row) => (row.key === key ? { ...row, ...change } : row)),
});

/** `by` is -1 (up) or 1 (down); a move past either end changes nothing. */
export function moveRow(draft: RoutineDraft, key: string, by: -1 | 1): RoutineDraft {
  const from = draft.rows.findIndex((row) => row.key === key);
  const rows = [...draft.rows];
  const moved = rows[from];
  const other = rows[from + by];
  if (!moved || !other) return draft;
  rows[from] = other;
  rows[from + by] = moved;
  return { ...draft, rows };
}

const typed = (draft: RoutineDraft): string =>
  JSON.stringify([
    draft.name,
    draft.weekday,
    draft.rows.map((row) => [row.exerciseId, row.sets, row.low, row.high, row.rest, row.hold]),
  ]);

/** Whether leaving would lose something the person typed or changed. */
export const draftChanged = (draft: RoutineDraft, loaded: RoutineDraft): boolean => typed(draft) !== typed(loaded);

export type RoutineProblem = {
  field: 'name' | 'lines' | 'targetSets' | 'repsLow' | 'repsHigh' | 'restSeconds';
  /** The row's key, for a problem of one exercise. */
  row?: string;
  message: RoutineEditorKey;
};

const whole = (raw: string, max: number): number | null => {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 && n <= max ? n : null;
};

/** Every problem at once, so each field shows its own. An empty upper number means the same as the lower one. */
export function checkRoutineDraft(draft: RoutineDraft): Result<RoutineInput, RoutineProblem[]> {
  const problems: RoutineProblem[] = [];
  const name = draft.name.normalize('NFC').trim();
  if (name === '') problems.push({ field: 'name', message: 'editor.nameRequired' });
  else if ([...name].length > NAME_MAX) problems.push({ field: 'name', message: 'editor.nameTooLong' });
  if (draft.rows.length === 0) problems.push({ field: 'lines', message: 'editor.linesRequired' });
  if (draft.rows.length > LINES_MAX) problems.push({ field: 'lines', message: 'editor.linesTooMany' });
  const lines = draft.rows.map((row) => {
    const sets = whole(row.sets, SETS_MAX);
    if (sets === null) problems.push({ field: 'targetSets', row: row.key, message: 'editor.setsInvalid' });
    const low = whole(row.low, REPS_MAX);
    if (low === null) problems.push({ field: 'repsLow', row: row.key, message: 'editor.lowInvalid' });
    const high = row.high.trim() === '' ? low : whole(row.high, REPS_MAX);
    if (row.high.trim() !== '' && high === null) {
      problems.push({ field: 'repsHigh', row: row.key, message: 'editor.highInvalid' });
    } else if (low !== null && high !== null && high < low) {
      problems.push({ field: 'repsHigh', row: row.key, message: 'editor.highBelowLow' });
    }
    const rest = row.rest.trim() === '' ? null : whole(row.rest, REST_MAX);
    if (row.rest.trim() !== '' && rest === null) {
      problems.push({ field: 'restSeconds', row: row.key, message: 'editor.restInvalid' });
    }
    return {
      exerciseId: row.exerciseId,
      targetSets: sets ?? 0,
      repsLow: low ?? 0,
      repsHigh: high ?? 0,
      restSeconds: rest,
      hold: row.hold,
    };
  });
  if (problems.length > 0) return err(problems);
  const weekday = draft.weekday === '' ? null : (Number(draft.weekday) as ScheduleWeekday);
  return ok({ name, weekday, lines });
}

/** The database names the field it refused, not the row. */
const REFUSED: Partial<Record<string, RoutineEditorKey>> = {
  name: 'editor.nameRequired',
  weekday: 'editor.weekdayInvalid',
  lines: 'editor.linesRequired',
  exerciseId: 'editor.exerciseUnknown',
  targetSets: 'editor.setsInvalid',
  repsLow: 'editor.lowInvalid',
  repsHigh: 'editor.highInvalid',
  restSeconds: 'editor.restInvalid',
};

/** The message of a refused save. */
export function routineSaveText(error: CommandError<RoutineError>): string {
  if (error.kind === 'stale_revision') return tRoutineEditor('editor.stale');
  if (error.kind === 'not_found') return tRoutineEditor('editor.deleted');
  if (error.kind === 'unconfirmed') return tRoutineEditor('editor.unconfirmed');
  if (error.kind === 'invalid') {
    if (error.field === 'name' && error.code === 'too_long') return tRoutineEditor('editor.nameTooLong');
    const key = REFUSED[error.field];
    if (key) return tRoutineEditor(key);
  }
  return t(baseCommandMessage(error) ?? 'error.generic');
}
