// The notification preference rows the server answers (Task 109; C-ID-17, C-ID-18). A row that does not parse is dropped
// rather than shown wrong: the preference only chooses when a person is reminded, it gates nothing (ADR-040 point 5).
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_KINDS,
  WEEKDAYS,
  type NotificationPreference,
  type Weekday,
} from '../model/notification.ts';

type Row = {
  kind?: unknown;
  localTime?: unknown;
  timeZone?: unknown;
  weekdays?: unknown;
  channel?: unknown;
  enabled?: unknown;
  revision?: unknown;
};

/** The stored preference of a server value, or null when the value is not one. */
export function toPreference(value: unknown): NotificationPreference | null {
  if (typeof value !== 'object' || value === null) return null;
  const row = value as Row;
  const kind = NOTIFICATION_KINDS.find((k) => k === row.kind);
  const channel = NOTIFICATION_CHANNELS.find((c) => c === row.channel);
  if (!kind || !channel) return null;
  if (typeof row.localTime !== 'string' || typeof row.timeZone !== 'string') return null;
  if (typeof row.enabled !== 'boolean' || typeof row.revision !== 'number') return null;
  if (!Array.isArray(row.weekdays)) return null;
  const weekdays = (row.weekdays as unknown[]).filter((d): d is Weekday => WEEKDAYS.some((w) => w === d));
  if (weekdays.length !== row.weekdays.length) return null;
  return {
    kind,
    localTime: row.localTime,
    timeZone: row.timeZone,
    weekdays,
    channel,
    enabled: row.enabled,
    revision: row.revision,
  };
}
