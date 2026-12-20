// Text helpers shared by the native strength screens: every visible string goes through t() (QG-07, ADR-014); decimals are
// formatted exactly in ro-RO (D-408), never through a float. The same rules as apps/web/src/domains/strength/ui/shared.tsx.
import { formatDecimal, pluralText, shortDate, t } from '@reps/i18n';
import type { LoadUnit, SetProblem, StrengthError } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { CommandError } from '../../platform/journal.ts';

/** "37,5 kg × 8": the stored value and unit, never converted (BR-015, D-310). */
export function setSummary(set: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): string {
  return t('set.summary', { load: formatDecimal(set.loadValue), unit: set.loadUnit, reps: String(set.reps) });
}

export { pluralText, shortDate };

export const setsText = (count: number): string => pluralText(t('workouts.sets', { n: String(count) }), count);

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
