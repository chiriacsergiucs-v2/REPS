// t() over the typed Romanian key table and Intl formatting in ro-RO (ADR-014, QG-07).
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import type { Decimal } from '@reps/shared/decimal';
import { ro } from './ro.ts';

export { PRIVACY_DATA_KEYS, PRIVACY_RECIPIENT_KEYS } from './ro-legal.ts';

export const LOCALE = 'ro-RO';
export type Key = keyof typeof ro;
/** A copy key (components.md common types). */
export type MessageKey = Key;

/**
 * The parameter list of a key of a text table: one params record when the key's text has a `{name}` placeholder, none
 * otherwise. Shared by `t` and the section functions (`tActivity`, `tReassign`, `tWidgets`).
 */
export type Params<
  T extends Readonly<Record<string, string>>,
  K extends keyof T,
> = T[K] extends `${string}{${string}}${string}` ? [params: Record<string, string>] : [];

/** Fills `{name}` placeholders from `params`; a name without a value stays as written (the text is never parsed as markup). */
export function fill(text: string, params?: Readonly<Record<string, string>>): string {
  return params ? text.replace(/\{(\w+)\}/g, (whole, name: string) => params[name] ?? whole) : text;
}

/** Romanian text for a key; `{name}` placeholders are filled from `params` (the text is never parsed as markup). */
export function t<K extends Key>(key: K, ...args: Params<typeof ro, K>): string {
  return fill(ro[key], args[0]);
}

/** A canonical decimal in ro-RO notation ("37.5" → "37,5"); the string is formatted exactly, never through a float. */
export function formatDecimal(value: Decimal, maximumFractionDigits = 20): string {
  return new Intl.NumberFormat(LOCALE, { maximumFractionDigits }).format(value as Intl.StringNumericLiteral);
}

export type MassUnit = 'kg' | 'lb' | 'g';
const UNIT = { kg: 'kilogram', lb: 'pound', g: 'gram' } as const;

/** A source's amount already rounded to 4 significant digits (vitamins and minerals), in ro-RO notation. */
export function formatAmount(value: number): string {
  return new Intl.NumberFormat(LOCALE, { maximumSignificantDigits: 4 }).format(value);
}

/** A quantity with its unit, e.g. "37,5 kg" (BR-015: display only, the stored value is unchanged). */
export function formatQuantity(value: Decimal, unit: MassUnit): string {
  return new Intl.NumberFormat(LOCALE, {
    style: 'unit',
    unit: UNIT[unit],
    maximumFractionDigits: 20,
  }).format(value as Intl.StringNumericLiteral);
}

/**
 * A civil date as Romanian text: 'short' "7 dec. 2026", 'long' "7 decembrie 2026", 'dayMonth' "7 dec." (no year);
 * formatted in UTC so no zone can shift the day (D-307).
 */
export function formatCivilDate(date: CivilDate, style: 'short' | 'long' | 'dayMonth' = 'short'): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(LOCALE, {
    timeZone: 'UTC',
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    ...(style === 'dayMonth' ? {} : { year: 'numeric' }),
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** An instant as "8 dec., 19:02" in the device's zone. */
export function formatDateTime(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(
    new Date(instant),
  );
}

/**
 * The text of a failed read's Error state (Task 783). `error` is the failed read's error as the screen holds it
 * (required, so a screen cannot forget to pass it; `undefined` only where the read has no error value). A read cut at
 * the server's row limit (`truncated`) says the list is too long, so a partial list is never shown as the whole one
 * (QG-15), and only with `hasPeriod` (the person chose a period here) also to narrow it; anything else shows `otherwise`, the screen's own failure text, or the generic error.
 */
export function readFailureText(
  error: { readonly kind: string } | undefined,
  otherwise?: string,
  { hasPeriod = false } = {},
): string {
  if (error?.kind !== 'truncated') return otherwise ?? t('error.generic');
  return t(hasPeriod ? 'state.truncatedPeriod' : 'state.truncated');
}

/** Romanian plural forms: one (1), few (0, 2-19, …02-…19) and other (20+, "de" form). */
export type PluralForms = { one: string; few: string; other: string };
/**
 * The CLDR plural category of a count in Romanian. Written here because Hermes, the Android app's engine, has no
 * `Intl.PluralRules`, and creating one at load stopped the app.
 */
export function pluralCategory(count: number): keyof PluralForms {
  const n = Math.abs(count);
  if (n === 1) return 'one';
  if (!Number.isFinite(n)) return 'other';
  if (!Number.isInteger(n) || n === 0) return 'few';
  const lastTwo = n % 100;
  return lastTwo >= 1 && lastTwo <= 19 ? 'few' : 'other';
}
export function plural(count: number, forms: PluralForms): string {
  return forms[pluralCategory(count)];
}

/** A register text with ` | `-separated one, few and other forms (RV3-012), e.g. t('food.entries', { n }). */
export function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = pluralCategory(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

/** "7 dec." without the year when the date is in the current year, else "7 dec. 2025" (SCR-020, G-029). */
export const shortDate = (date: CivilDate, today: CivilDate): string =>
  formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');

/** The clock time of an instant, e.g. "08:30", in the given zone or the device's own. */
export function formatTime(instant: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {}),
  }).format(new Date(instant));
}

/** A calendar month as Romanian text, e.g. "decembrie 2026". */
export function formatMonth(month: CivilMonth): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

/** A whole percent as Romanian text, e.g. 48 → "48 %" (Task 82; the number is formatted as given, never rounded here). */
export function formatPercent(whole: number): string {
  return new Intl.NumberFormat(LOCALE, { style: 'unit', unit: 'percent', maximumFractionDigits: 20 }).format(whole);
}

// Text mappers the web and mobile screens share. Only mappers that take no domain type are here: the domain-typed
// ones (category names, activity source, export headers, sign-in errors) have no shared home without an ADR.

/** The items' names for screen readers: a repeated name gets its ordinal, so no two buttons are called the same. */
export function uniqueNames(names: ReadonlyArray<string>): string[] {
  return names.map((name, index) =>
    names.indexOf(name) === names.lastIndexOf(name)
      ? name
      : t('a11y.ordinalItem', { item: name, n: String(names.slice(0, index + 1).filter((x) => x === name).length) }),
  );
}

/** An instant as "8 dec." in the device's zone. */
export function formatDay(instant: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(new Date(instant));
}

/** How many times an invitation's link was reissued. */
export function reissueText(n: number): string {
  return plural(n, {
    one: t('pending.reissues.one', { n: String(n) }),
    few: t('pending.reissues.few', { n: String(n) }),
    other: t('pending.reissues.other', { n: String(n) }),
  });
}

/** "20 dec. 2026, 10:00" in the device's own zone; an unreadable instant is shown as empty, never guessed. */
export function formatStart(instant: string): string {
  const date = new Date(instant);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function formatDuration(seconds: number | null): string {
  if (seconds === null) return '';
  if (seconds < 60) return t('activitySource.duration.s', { s: String(seconds) });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('activitySource.duration.m', { m: String(minutes) });
  return t('activitySource.duration.hm', { h: String(Math.floor(minutes / 60)), m: String(minutes % 60) });
}

export const formatMetres = (value: Decimal | null): string =>
  value === null ? '' : t('activitySource.unit.m', { v: formatDecimal(value) });

export const formatKcal = (value: Decimal | null): string =>
  value === null ? '' : t('activitySource.unit.kcal', { v: formatDecimal(value) });

// The food export's copy table (SCR-055, Task 98), exported for the native export screen (Task 741). The web keeps
// importing the file by path so its start bundle does not carry it (QG-18, D-481); a native bundle has no such split.
export { roExportFood, tFood, type ExportFoodKey } from './ro-export-food.ts';
// The whole-journal export's copy table (SCR-055, Task 908), exported the same way.
export { roExportJournal, tJournal, type ExportJournalKey } from './ro-export-journal.ts';
