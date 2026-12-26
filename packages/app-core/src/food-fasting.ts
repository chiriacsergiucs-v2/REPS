// The texts and the date-time input of the fasting section (F-092), once for the web and the Expo app (ADR-041).
import { fastDuration, type Fast } from '@reps/domain-food';
import { LOCALE, t } from '@reps/i18n';
import { instantsAt, wallClock, type CivilDate, type IanaZone, type Instant } from '@reps/shared/time';

/** "Durată: 16 h 5 min"; nothing when the end is before the start (the error stays a value, never a clamp). */
export function durationText(fast: Fast, now: Instant): string | null {
  const d = fastDuration({ startedAt: fast.startedAt, endedAt: fast.endedAt, now });
  if (!d.ok) return null;
  return t('food.fasting.elapsed', { h: String(Math.floor(d.value.minutes / 60)), m: String(d.value.minutes % 60) });
}

/** YYYY-MM-DDTHH:MM in the journal's zone, the value of the date and time field. */
export const toLocalInput = (instant: Instant, zone: IanaZone): string => {
  const wall = wallClock(instant, zone);
  return `${wall.date}T${wall.time}`;
};

/** The instant of a field's value; null when it is unreadable. */
export const fromLocalInput = (value: string, zone: IanaZone): Instant | null => {
  const [date, time] = value.trim().split('T');
  if (!date || !time) return null;
  return instantsAt(date as CivilDate, time.slice(0, 5), zone)[0] ?? null;
};

export const whenText = (instant: Instant, zone: IanaZone): string =>
  new Intl.DateTimeFormat(LOCALE, { timeZone: zone, dateStyle: 'short', timeStyle: 'short' }).format(new Date(instant));
