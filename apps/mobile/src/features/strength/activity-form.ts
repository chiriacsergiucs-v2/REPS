// The pure form rules of the activity screen (D-514: check, never clamp): the typed values, what is sent and the one-line
// texts of an entry.
import { formatDecimal } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import type { ActivityEntry, ActivityFormValues } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { inputText } from './shared.ts';

export type Values = {
  date: CivilDate;
  kind: string;
  minutes: string;
  seconds: string;
  distance: string;
  steps: string;
  note: string;
};

export const emptyValues = (date: CivilDate): Values => ({
  date,
  kind: '',
  minutes: '',
  seconds: '',
  distance: '',
  steps: '',
  note: '',
});

export const valuesOf = (entry: ActivityEntry): Values => ({
  date: entry.activityDate,
  kind: entry.kind,
  minutes: entry.durationSeconds === null ? '' : String(Math.floor(entry.durationSeconds / 60)),
  seconds: entry.durationSeconds === null ? '' : String(entry.durationSeconds % 60),
  distance: entry.distanceM === null ? '' : inputText(entry.distanceM),
  steps: entry.steps === null ? '' : String(entry.steps),
  note: entry.note ?? '',
});

/**
 * The duration the form sends, in seconds, as text for `validateActivity`: minutes and seconds combined when both are whole
 * numbers; anything else is passed on as typed so the validator names the problem (never clamped, ADR-012).
 */
function durationText(minutes: string, seconds: string): string {
  const m = minutes.trim();
  const s = seconds.trim();
  if (m === '' && s === '') return '';
  const whole = (text: string) => /^\d+$/.test(text);
  if (m !== '' && !whole(m)) return m;
  if (s !== '' && !whole(s)) return s;
  return String((m === '' ? 0 : Number(m)) * 60 + (s === '' ? 0 : Number(s)));
}

export const toFormValues = (v: Values): ActivityFormValues => ({
  activityDate: v.date,
  kind: v.kind,
  durationSeconds: durationText(v.minutes, v.seconds),
  distanceM: v.distance,
  steps: v.steps,
  note: v.note,
});

/** The measures of an entry as one line: duration, distance and steps, whichever are given. */
export function measuresText(entry: Pick<ActivityEntry, 'durationSeconds' | 'distanceM' | 'steps'>): string {
  const parts: string[] = [];
  if (entry.durationSeconds !== null) {
    const m = Math.floor(entry.durationSeconds / 60);
    const s = entry.durationSeconds % 60;
    if (m > 0) parts.push(tActivity('activity.summary.minutes', { value: formatDecimal(String(m) as Decimal) }));
    if (s > 0 || m === 0) parts.push(tActivity('activity.summary.seconds', { value: String(s) }));
  }
  if (entry.distanceM !== null)
    parts.push(tActivity('activity.summary.distance', { value: formatDecimal(entry.distanceM) }));
  if (entry.steps !== null)
    parts.push(tActivity('activity.summary.steps', { value: formatDecimal(String(entry.steps) as Decimal) }));
  return parts.join(' · ');
}

/** The typed values as one line, as typed and not validated, for the "mine" side of the conflict panel. */
export function typedText(v: Values): string {
  const parts = [v.kind.trim()];
  if (v.minutes.trim() !== '') parts.push(tActivity('activity.summary.minutes', { value: v.minutes.trim() }));
  if (v.seconds.trim() !== '') parts.push(tActivity('activity.summary.seconds', { value: v.seconds.trim() }));
  if (v.distance.trim() !== '') parts.push(tActivity('activity.summary.distance', { value: v.distance.trim() }));
  if (v.steps.trim() !== '') parts.push(tActivity('activity.summary.steps', { value: v.steps.trim() }));
  return parts.filter(Boolean).join(' · ');
}
