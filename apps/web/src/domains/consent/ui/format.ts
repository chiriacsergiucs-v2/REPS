// Display helpers of the consent screens: category names and instants in ro-RO (ADR-014). Instants are shown in the
// device's zone.
import { formatDateTime, t } from '@reps/i18n';
import { categoryList } from '@reps/app-core/consent';
import type { Category, GrantState } from '@reps/domain-consent/model';

export { categoryList };

export const categoryName = (c: Category): string => (c === 'workouts' ? t('sharing.workouts') : t('sharing.food'));
export const stateName = (s: GrantState): string => (s === 'shared' ? t('sharing.shared') : t('sharing.notShared'));

export { formatDateTime };
