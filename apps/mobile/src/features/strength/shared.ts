// Text helpers shared by the native strength screens: every visible string goes through t() (QG-07, ADR-014); decimals are
// formatted exactly in ro-RO (D-408), never through a float. The same rules as apps/web/src/domains/strength/ui/shared.tsx.
import { pluralText, shortDate, t } from '@reps/i18n';
import type { SetProblem } from '@reps/domain-strength';
export { commandText, setSummary } from '@reps/app-core/strength';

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

export { inputText } from '@reps/shared/decimal';
