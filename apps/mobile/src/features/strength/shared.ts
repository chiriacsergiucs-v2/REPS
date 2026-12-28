// Text helpers shared by the native strength screens: every visible string goes through t() (QG-07, ADR-014); decimals are
// formatted exactly in ro-RO (D-408), never through a float. The same rules as apps/web/src/domains/strength/ui/shared.tsx.
import { pluralText, shortDate } from '@reps/i18n';
import { tRunD } from '@reps/i18n/run-d';
export { commandText, setProblemText, setsText, setSummary } from '@reps/app-core/strength';

export { pluralText, shortDate };

export { inputText } from '@reps/shared/decimal';

/** The rating of a set as shown (F-050); an unrated set is never shown as 0. */
export const effortText = ({ effort }: { effort?: number }): string =>
  effort === undefined ? tRunD('strength.effort.unrated') : tRunD('strength.effort.rated', { value: String(effort) });
