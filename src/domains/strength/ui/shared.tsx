// What every strength screen gets from the shell, and the text helpers they share. Every visible string goes through
// t() (QG-07, ADR-014); decimals are formatted exactly in ro-RO (D-408), never through a float.
import type { ReactElement } from 'react';
import { formatCivilDate, formatDecimal, LOCALE, t } from '../../../platform/i18n/index.ts';
import type { CommandError } from '../../../platform/commands/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import type { CivilDate, CivilMonth, IanaZone, Instant } from '../../../shared/time.ts';
import type { StrengthData } from '../data/index.ts';
import type { LoadUnit, SetProblem, StrengthError } from '../model/index.ts';

/** In-app paths of the strength routes, built by src/app from its route constants (UI-D02). */
export interface StrengthNav {
  workouts: string;
  active: string;
  session(id: Uuid): string;
  /** Null when F-045 is not enabled. */
  calendar: ((month?: CivilMonth) => string) | null;
  /** Null when F-060 is not enabled. */
  exportPath: string | null;
  /** Null when F-023 is not enabled: the import offer on SCR-020 (UIAC-SCR020-03). */
  importPath?: string | null;
  href(path: string): string;
  go(path: string, options?: { replace?: boolean }): void;
}

/** The optional features of the strength screens (each is enabled by its feature constant in src/app). */
export type StrengthFeatures = {
  plates: boolean;
  restTimer: boolean;
  reminder: boolean;
  rename: boolean;
};

export interface StrengthContext {
  data: StrengthData;
  accountId: AccountId;
  nav: StrengthNav;
  now: () => Instant;
  zone: IanaZone;
  online: boolean;
  features: StrengthFeatures;
}

/** "Set 2 · 37,5 kg × 8": the stored value and unit, never converted (BR-015, D-310). */
export function setSummary(set: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): string {
  return t('set.summary', { load: formatDecimal(set.loadValue), unit: set.loadUnit, reps: String(set.reps) });
}

const plurals = new Intl.PluralRules(LOCALE);
/** A register text with ` | `-separated one, few and other forms. */
export function pluralText(text: string, count: number): string {
  const [one = '', few = '', other = ''] = text.split(' | ');
  const category = plurals.select(count);
  return category === 'one' ? one : category === 'few' ? few : other;
}

export const setsText = (count: number): string => pluralText(t('workouts.sets', { n: String(count) }), count);

/** "7 dec." without the year when the date is in the current year (screens.md SCR-020). */
export function shortDate(date: CivilDate, today: CivilDate): string {
  return formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');
}

/** The message of a set field problem (F-018 E1..E3). */
export function setProblemText(problem: SetProblem): string {
  if (problem.field === 'loadUnit') return t('active.unitRequired');
  if (problem.field === 'loadValue') {
    return problem.code === 'negative' ? t('active.loadNotNegative') : t('form.number');
  }
  return problem.code === 'below_one'
    ? t('active.repsMin')
    : problem.code === 'not_integer'
      ? t('active.repsInteger')
      : t('form.number');
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<StrengthError>): string {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('error.generic');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  return t('error.generic');
}

/** A stored decimal as editable text: comma decimal mark, no grouping, so it parses back exactly (D-352). */
export const inputText = (value: Decimal): string => value.replace('.', ',');

export const newId = (): Uuid => crypto.randomUUID() as Uuid;

/** An inline problem message (announced; never colour alone, design-system.md §8). */
export function Problem({ text }: { text: string | null }): ReactElement | null {
  return text ? (
    <p className="field__error" role="alert">
      {text}
    </p>
  ) : null;
}
