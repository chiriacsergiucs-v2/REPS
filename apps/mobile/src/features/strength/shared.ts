// Text helpers shared by the native strength screens: every visible string goes through t() (QG-07, ADR-014); decimals are
// formatted exactly in ro-RO (D-408), never through a float. The same rules as apps/web/src/domains/strength/ui/shared.tsx.
import { formatCivilDate, formatDecimal, LOCALE, t } from '@ritm/i18n';
import type { LoadUnit, SetProblem, StrengthError } from '@ritm/domain-strength';
import type { Decimal } from '@ritm/shared/decimal';
import type { CivilDate } from '@ritm/shared/time';
import type { CommandError } from '../../platform/journal.ts';

/** "37,5 kg × 8": the stored value and unit, never converted (BR-015, D-310). */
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

/** "7 dec." without the year when the date is in the current year, else with it. */
export function shortDate(date: CivilDate, today: CivilDate): string {
  return formatCivilDate(date, date.slice(0, 4) === today.slice(0, 4) ? 'dayMonth' : 'short');
}

/** The message of a set field problem (F-018 E1..E3). */
export function setProblemText(problem: SetProblem): string {
  if (problem.field === 'loadUnit') return t('active.unitRequired');
  if (problem.field === 'loadValue')
    return problem.code === 'negative' ? t('active.loadNotNegative') : t('form.number');
  return problem.code === 'below_one'
    ? t('active.repsMin')
    : problem.code === 'not_integer'
      ? t('active.repsInteger')
      : t('form.number');
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<StrengthError>): string {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  if (error.kind === 'consent_required') return t('consent.required');
  return t('error.generic');
}

/** A stored decimal as editable text: comma decimal mark, no grouping, so it parses back exactly (D-352). */
export const inputText = (value: Decimal): string => value.replace('.', ',');
