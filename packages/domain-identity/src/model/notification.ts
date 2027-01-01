// Notification preferences (Task 109, PT-034; F-009, F-040, F-072; ADR-040): the types, the validator and the message
// key of each problem. Pure: the kernel only, no React and no backend SDK. The server stays the authority and answers
// the same fields (`identity_save_notification_preference`, Task 108); nothing here repairs or clamps a value, a wrong
// one is a typed problem with its field (QG-15, ADR-012). The time of day is a wall-clock time stored with the IANA zone
// it is read in (ADR-013), so "08:00" stays 08:00 across a clock change. A stored opt-in is not proof of eligibility
// and the journals work with no preference at all (ADR-040 point 5).
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';

/** The kinds a person sets for their own journal: meals (F-040), water and workouts (setup wizard). */
export const REMINDER_KINDS = ['meal_reminder', 'water_reminder', 'workout_reminder'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** Every kind: the reminders and the trainer's coaching digest (F-072, owner decision G3). */
export const NOTIFICATION_KINDS = [...REMINDER_KINDS, 'coaching_digest'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/** Email and the in-app prompt; no web push (Question 57). The coaching digest is email only. */
export const NOTIFICATION_CHANNELS = ['email', 'in_app'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

/** ISO weekday: 1 is Monday, 7 is Sunday. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** What a person sets. `localTime` is "HH:MM" on a 24-hour clock. */
export type NotificationDraft = {
  kind: NotificationKind;
  localTime: string;
  timeZone: string;
  weekdays: ReadonlyArray<Weekday>;
  channel: NotificationChannel;
  enabled: boolean;
};

/** A stored preference; `revision` is the base of the next save. */
export type NotificationPreference = NotificationDraft & { revision: number };

export type PreferenceField = 'kind' | 'localTime' | 'timeZone' | 'weekdays' | 'channel' | 'enabled' | 'baseRevision';
export type PreferenceProblem = Invalid<PreferenceField>;

/** The message key of each problem the validator or the server's Invalid answer can carry (copy: `@reps/i18n/reminders`). */
export type PreferenceMessageKey =
  | 'reminders.error.kind'
  | 'reminders.error.localTime'
  | 'reminders.error.timeZone'
  | 'reminders.error.weekdays'
  | 'reminders.error.weekdaysDuplicate'
  | 'reminders.error.channel'
  | 'reminders.error.digestChannel'
  | 'reminders.error.enabled'
  | 'reminders.error.baseRevision';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const problem = (field: PreferenceField, code: string): PreferenceProblem => ({ kind: 'invalid', field, code });

/** True when the runtime knows `name` as an IANA zone (the same test the server makes, by its zone table). */
function knownZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('ro-RO', { timeZone: name });
    return name.length >= 1 && name.length <= 64;
  } catch {
    return false;
  }
}

/** Raw values as a form holds them: nothing is trusted. */
export type RawPreference = {
  kind: string;
  localTime: string;
  timeZone: string;
  weekdays: ReadonlyArray<number>;
  channel: string;
  enabled: boolean;
};

/**
 * Valid input returns the draft the command sends; the first wrong value returns its problem. A repeated weekday is
 * refused, never merged; the weekdays come back sorted (the order carries no meaning).
 */
export function validatePreference(raw: RawPreference): Result<NotificationDraft, PreferenceProblem> {
  const kind = NOTIFICATION_KINDS.find((k) => k === raw.kind);
  if (!kind) return err(problem('kind', 'invalid'));
  if (!TIME.test(raw.localTime)) return err(problem('localTime', 'invalid'));
  if (!knownZone(raw.timeZone)) return err(problem('timeZone', 'invalid'));
  const listed = raw.weekdays.every((d) => WEEKDAYS.some((w) => w === d));
  if (raw.weekdays.length === 0 || raw.weekdays.length > 7 || !listed) return err(problem('weekdays', 'invalid'));
  const days = WEEKDAYS.filter((d) => raw.weekdays.includes(d));
  if (days.length !== raw.weekdays.length) return err(problem('weekdays', 'duplicate'));
  const channel = NOTIFICATION_CHANNELS.find((c) => c === raw.channel);
  if (!channel) return err(problem('channel', 'invalid'));
  if (kind === 'coaching_digest' && channel !== 'email') return err(problem('channel', 'digest_email_only'));
  return ok({ kind, localTime: raw.localTime, timeZone: raw.timeZone, weekdays: days, channel, enabled: raw.enabled });
}

/** The message key of a problem from `validatePreference` or from the server's Invalid answer. */
export function preferenceProblemKey(p: PreferenceProblem): PreferenceMessageKey {
  switch (p.field) {
    case 'kind':
      return 'reminders.error.kind';
    case 'localTime':
      return 'reminders.error.localTime';
    case 'timeZone':
      return 'reminders.error.timeZone';
    case 'weekdays':
      return p.code === 'duplicate' ? 'reminders.error.weekdaysDuplicate' : 'reminders.error.weekdays';
    case 'channel':
      return p.code === 'digest_email_only' ? 'reminders.error.digestChannel' : 'reminders.error.channel';
    case 'enabled':
      return 'reminders.error.enabled';
    case 'baseRevision':
      return 'reminders.error.baseRevision';
  }
}
