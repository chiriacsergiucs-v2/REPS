// Activity entries (Task 86, was PT-011; PF-034 Exercise, steps and activity logging; ADR-030, C-ST-30..C-ST-33). The
// device half of the checks of `private.strength_activity_invalid` (migrations 20261220000220 and 20261220000241,
// D-514), with the same fields and codes, so a value the model accepts is one the server accepts:
// - `activityDate` a real calendar day, else `not_a_date`;
// - `kind` the client's own text (the offered kinds are open, ADR-030), NFC-normalized and trimmed of spaces as SQL
//   btrim does; blank is `required`, over 200 characters `too_long` (code points, as SQL char_length, D-510);
// - `durationSeconds` and `steps` whole numbers from 0 to 2,147,483,647: below 0 is `negative`; a fraction, a value
//   over the range or text that is not a number is `invalid`;
// - `distanceM` metres as an exact decimal (D-408): below 0 is `negative`, not a number is `invalid`;
// - at least one of duration, distance and steps, else `measures` `required`;
// - `note` optional, trimmed as `kind`, over 2,000 characters `too_long`.
// Nothing is clamped or rounded (ADR-012); each problem is a typed value with its field. No calorie estimate and no MET
// value (ADR-030 Decision 4). Pure: imports only the shared kernel (EN-4).
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import type { ActivityEntry, ActivityInput, ActivityProblem } from './types.ts';

/** D-514: the upper bound of an activity kind, in code points after trimming. */
export const ACTIVITY_KIND_MAX = 200;
/** D-514: the upper bound of an activity note, in code points after trimming. */
export const ACTIVITY_NOTE_MAX = 2000;
/** The largest duration or step count the server stores (the SQL integer range). */
export const ACTIVITY_COUNT_MAX = 2_147_483_647;

/** The text of the activity form, as typed. An empty number field means "not given". */
export type ActivityFormValues = {
  activityDate: string;
  kind: string;
  durationSeconds: string;
  distanceM: string;
  steps: string;
  note: string;
};

/** What the activity form of the web and the phone holds, as typed; the duration is two fields. */
export type ActivityValues<D extends string = string> = {
  date: D;
  kind: string;
  minutes: string;
  seconds: string;
  distance: string;
  steps: string;
  note: string;
};

export const emptyActivityValues = <D extends string>(date: D): ActivityValues<D> => ({
  date,
  kind: '',
  minutes: '',
  seconds: '',
  distance: '',
  steps: '',
  note: '',
});

/** The form of a stored entry, in ro-RO typing: a decimal comma and no grouping. */
export const activityValuesOf = (entry: ActivityEntry): ActivityValues<CivilDate> => ({
  date: entry.activityDate,
  kind: entry.kind,
  minutes: entry.durationSeconds === null ? '' : String(Math.floor(entry.durationSeconds / 60)),
  seconds: entry.durationSeconds === null ? '' : String(entry.durationSeconds % 60),
  distance: entry.distanceM === null ? '' : entry.distanceM.replace('.', ','),
  steps: entry.steps === null ? '' : String(entry.steps),
  note: entry.note ?? '',
});

/**
 * The duration the form sends, in seconds, as text for `validateActivity`: minutes and seconds combined when both are
 * whole numbers; anything else is passed on as typed so the validator names the problem (never clamped, ADR-012).
 */
export function activityDurationText(minutes: string, seconds: string): string {
  const m = minutes.trim();
  const s = seconds.trim();
  if (m === '' && s === '') return '';
  const whole = (text: string) => /^\d+$/.test(text);
  if (m !== '' && !whole(m)) return m;
  if (s !== '' && !whole(s)) return s;
  return String((m === '' ? 0 : Number(m)) * 60 + (s === '' ? 0 : Number(s)));
}

export const toActivityFormValues = (v: ActivityValues): ActivityFormValues => ({
  activityDate: v.date,
  kind: v.kind,
  durationSeconds: activityDurationText(v.minutes, v.seconds),
  distanceM: v.distance,
  steps: v.steps,
  note: v.note,
});

/** The message key of each problem the validator can return (the copy is added with the screen, Task 88). */
export type ActivityMessageKey =
  | 'activity.dateInvalid'
  | 'activity.kindRequired'
  | 'activity.kindTooLong'
  | 'activity.noteTooLong'
  | 'activity.measuresRequired'
  | 'activity.notNegative'
  | 'activity.wholeNumber'
  | 'activity.number';

/** SQL btrim(text): removes spaces only, not other white space. */
const trimSpaces = (text: string): string => text.replace(/^ +| +$/g, '');
/** The text the server stores: NFC-normalized, then trimmed of spaces. */
const stored = (text: string): string => trimSpaces(text.normalize('NFC'));
/** SQL char_length on a UTF-8 database: one per code point. */
const codePoints = (text: string): number => [...text].length;

type Measure<T> = { kind: 'empty' } | { kind: 'value'; value: T } | { kind: 'problem'; code: string };

function readCount(raw: string): Measure<number> {
  if (raw.trim() === '') return { kind: 'empty' };
  const parsed = parseDecimalRo(raw);
  if (!parsed.ok) return { kind: 'problem', code: 'invalid' };
  if (parsed.value.startsWith('-')) return { kind: 'problem', code: 'negative' };
  if (parsed.value.includes('.')) return { kind: 'problem', code: 'invalid' };
  const value = Number(parsed.value);
  if (!Number.isSafeInteger(value) || value > ACTIVITY_COUNT_MAX) return { kind: 'problem', code: 'invalid' };
  return { kind: 'value', value };
}

function readDistance(raw: string): Measure<Decimal> {
  if (raw.trim() === '') return { kind: 'empty' };
  const parsed = parseDecimalRo(raw);
  if (!parsed.ok) return { kind: 'problem', code: 'invalid' };
  if (parsed.value.startsWith('-')) return { kind: 'problem', code: 'negative' };
  return { kind: 'value', value: parsed.value };
}

/** C-ST-30, C-ST-31 input checks: the entry to send, or every problem with its field. */
export function validateActivity(values: ActivityFormValues): Result<ActivityInput, ActivityProblem[]> {
  const problems: ActivityProblem[] = [];
  const date = parseCivilDate(values.activityDate);
  if (!date.ok) problems.push({ kind: 'invalid', field: 'activityDate', code: 'not_a_date' });

  const kind = stored(values.kind);
  if (kind === '') problems.push({ kind: 'invalid', field: 'kind', code: 'required' });
  else if (codePoints(kind) > ACTIVITY_KIND_MAX) problems.push({ kind: 'invalid', field: 'kind', code: 'too_long' });

  const duration = readCount(values.durationSeconds);
  if (duration.kind === 'problem') problems.push({ kind: 'invalid', field: 'durationSeconds', code: duration.code });
  const distance = readDistance(values.distanceM);
  if (distance.kind === 'problem') problems.push({ kind: 'invalid', field: 'distanceM', code: distance.code });
  const steps = readCount(values.steps);
  if (steps.kind === 'problem') problems.push({ kind: 'invalid', field: 'steps', code: steps.code });
  if (duration.kind === 'empty' && distance.kind === 'empty' && steps.kind === 'empty') {
    problems.push({ kind: 'invalid', field: 'measures', code: 'required' });
  }

  const note = stored(values.note);
  if (codePoints(note) > ACTIVITY_NOTE_MAX) problems.push({ kind: 'invalid', field: 'note', code: 'too_long' });

  if (problems.length > 0 || !date.ok) return err(problems);
  return ok({
    activityDate: date.value as CivilDate,
    kind,
    durationSeconds: duration.kind === 'value' ? duration.value : null,
    distanceM: distance.kind === 'value' ? distance.value : null,
    steps: steps.kind === 'value' ? steps.value : null,
    note: note === '' ? null : note,
  });
}

/** The limit a too-long problem names in its text (kind or note), else null; the text takes it as `{max}` (A10-8). */
export function activityProblemMax(problem: ActivityProblem): number | null {
  if (problem.code !== 'too_long') return null;
  return problem.field === 'kind' ? ACTIVITY_KIND_MAX : problem.field === 'note' ? ACTIVITY_NOTE_MAX : null;
}

/** The message key of a problem from validateActivity or from the server's Invalid answer (C-ST-30, C-ST-31). */
export function activityProblemKey(problem: ActivityProblem): ActivityMessageKey {
  switch (problem.field) {
    case 'activityDate':
      return 'activity.dateInvalid';
    case 'kind':
      return problem.code === 'too_long' ? 'activity.kindTooLong' : 'activity.kindRequired';
    case 'note':
      return 'activity.noteTooLong';
    case 'measures':
      return 'activity.measuresRequired';
    case 'durationSeconds':
    case 'steps':
      return problem.code === 'negative' ? 'activity.notNegative' : 'activity.wholeNumber';
    case 'distanceM':
      return problem.code === 'negative' ? 'activity.notNegative' : 'activity.number';
  }
}
