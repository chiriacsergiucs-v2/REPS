// The one-line texts of an activity entry, once for the web and the Expo app (ADR-041). Its own subpath, so the activity
// copy table loads only with the activity screen (QG-18, D-481).
import type { ActivityEntry, ActivityValues } from '@reps/domain-strength';
import { formatDecimal, pluralText } from '@reps/i18n';
import { tActivity } from '@reps/i18n/activity';
import type { Decimal } from '@reps/shared/decimal';

/** "1 pas", "5 pași", "20 de pași"; text that is not a number takes the plain plural. */
function stepsText(value: string, count: number): string {
  return pluralText(tActivity('activity.summary.steps', { value }), Number.isFinite(count) ? count : 2);
}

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
  if (entry.steps !== null) parts.push(stepsText(formatDecimal(String(entry.steps) as Decimal), entry.steps));
  return parts.join(' · ');
}

/** The typed values as one line, as typed and not validated, for the "mine" side of the conflict panel. */
export function typedText(v: ActivityValues): string {
  const parts = [v.kind.trim()];
  if (v.minutes.trim() !== '') parts.push(tActivity('activity.summary.minutes', { value: v.minutes.trim() }));
  if (v.seconds.trim() !== '') parts.push(tActivity('activity.summary.seconds', { value: v.seconds.trim() }));
  if (v.distance.trim() !== '') parts.push(tActivity('activity.summary.distance', { value: v.distance.trim() }));
  if (v.steps.trim() !== '') parts.push(stepsText(v.steps.trim(), Number(v.steps.trim())));
  return parts.filter(Boolean).join(' · ');
}
