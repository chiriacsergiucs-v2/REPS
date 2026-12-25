// Civil dates and instants (ADR-013, D-307). A civil date is a calendar day with no zone and is never recomputed after
// it is stored; an instant is an ISO 8601 UTC time from the server clock. Date arithmetic uses ISO strings; no date
// library in V1. Functions never read the clock: "now" is passed in (components.md › Separation).
import type { Brand } from './ids.ts';
import { logUnexpected } from './logger.ts';
import { err, ok, type Result } from './result.ts';

/** 'YYYY-MM-DD', no zone (D-307). */
export type CivilDate = Brand<string, 'CivilDate'>;
/** ISO 8601 UTC, server time. */
export type Instant = Brand<string, 'Instant'>;
/** IANA zone name, e.g. 'Europe/Bucharest'. */
export type IanaZone = Brand<string, 'IanaZone'>;

const CIVIL = /^(\d{4})-(\d{2})-(\d{2})$/;
const pad = (n: number, w = 2) => String(n).padStart(w, '0');
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/** Accepts only a real calendar day ('2026-13-40' and '2026-02-30' are `not_a_date`). */
export function parseCivilDate(raw: string): Result<CivilDate, 'not_a_date'> {
  const m = CIVIL.exec(raw);
  if (!m) return err('not_a_date');
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return err('not_a_date');
  return ok(raw as CivilDate);
}

/** Calendar arithmetic on the civil date itself (UTC noon is only an internal pivot; no zone is involved). */
export function addDays(date: CivilDate, days: number): CivilDate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days, 12));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}` as CivilDate;
}

export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** The ISO weekday of a civil date, Monday = 1 .. Sunday = 7. */
export function isoWeekday(date: CivilDate): IsoWeekday {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return (day === 0 ? 7 : day) as IsoWeekday;
}

/** The Monday of the week that holds a civil date (D-334). */
export function mondayOf(date: CivilDate): CivilDate {
  return addDays(date, 1 - isoWeekday(date));
}

export function isIanaZone(raw: string): raw is IanaZone {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: raw });
    return raw.includes('/') || raw === 'UTC';
  } catch {
    return false;
  }
}

let deviceZoneName: IanaZone | null | undefined;
/**
 * The device's IANA zone (D-306, D-334), read once per app run. When the runtime names no valid zone the miss is logged
 * once by code and `fallback` is returned: UTC unless the caller names another (ConsentSection: the pilot zone, D-490).
 */
export function deviceZone(fallback: IanaZone = 'UTC' as IanaZone): IanaZone {
  if (deviceZoneName === undefined) {
    const name: unknown = Intl.DateTimeFormat().resolvedOptions().timeZone;
    deviceZoneName = typeof name === 'string' && isIanaZone(name) ? name : null;
    if (deviceZoneName === null) logUnexpected({ source: 'shared.time', code: 'device_zone_unavailable' });
  }
  return deviceZoneName ?? fallback;
}

type Wall = { date: CivilDate; time: string; offsetMinutes: number };

/** The wall-clock date, time ('HH:MM') and UTC offset of an instant in a zone. */
export function wallClock(instant: Instant, zone: IanaZone): Wall {
  const ms = Date.parse(instant);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'));
  return {
    date: `${pad(get('year'), 4)}-${pad(get('month'))}-${pad(get('day'))}` as CivilDate,
    time: `${pad(get('hour'))}:${pad(get('minute'))}`,
    offsetMinutes: Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000),
  };
}

/** The device's local calendar date at an instant: the default journal date (D-306) and session date (D-334). */
export function civilDateAt(instant: Instant, zone: IanaZone): CivilDate {
  return wallClock(instant, zone).date;
}

/**
 * Every instant that a local wall-clock label names in a zone, earliest first: one normally, two in a repeated hour,
 * none in a skipped hour [B:567]. A label alone does not identify an instant; an instant always does.
 */
export function instantsAt(date: CivilDate, time: string, zone: IanaZone): Instant[] {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  const naive = Date.UTC(y, m - 1, d, hh, mm);
  const hour = 3_600_000;
  const offsets = new Set(
    [naive - 12 * hour, naive + 12 * hour].map(
      (t) => wallClock(new Date(t).toISOString() as Instant, zone).offsetMinutes,
    ),
  );
  const found = new Set<number>();
  for (const off of offsets) {
    const candidate = naive - off * 60_000;
    if (wallClock(new Date(candidate).toISOString() as Instant, zone).offsetMinutes === off) found.add(candidate);
  }
  return [...found].sort((a, b) => a - b).map((t) => new Date(t).toISOString() as Instant);
}

/** 'YYYY-MM', a calendar month with no zone (route `:luna`, navigation.md §3). */
export type CivilMonth = Brand<string, 'CivilMonth'>;

export function parseCivilMonth(raw: string): Result<CivilMonth, 'not_a_month'> {
  const m = /^(\d{4})-(\d{2})$/.exec(raw);
  const month = Number(m?.[2]);
  return m && month >= 1 && month <= 12 ? ok(raw as CivilMonth) : err('not_a_month');
}

export function addMonths(month: CivilMonth, months: number): CivilMonth {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + months;
  return `${pad(Math.floor(index / 12), 4)}-${pad((index % 12) + 1)}` as CivilMonth;
}
