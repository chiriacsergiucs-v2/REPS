// Text helpers shared by the native strength screens: every visible string goes through t() (QG-07, ADR-014); decimals are
// formatted exactly in ro-RO (D-408), never through a float. The same rules as apps/web/src/domains/strength/ui/shared.tsx.
import { pluralText, shortDate } from '@reps/i18n';
export { commandText, setProblemText, setsText, setSummary } from '@reps/app-core/strength';

export { pluralText, shortDate };

export { inputText } from '@reps/shared/decimal';
