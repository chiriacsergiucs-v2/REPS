// The "recent" tab of the add screen (Task 263, F-102): the owner's last saved entries; a choice opens the copy form.
import { useCallback, type ReactElement } from 'react';
import type { FoodEntry, FoodRecent } from '@reps/domain-food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { CivilDate } from '@reps/shared/time';
import {
  Button,
  EmptyState,
  LoadingState,
  readFailureText,
  useLoad,
  uniqueNames,
  ReadError,
} from '../../../ui-kit/index.ts';
import { energyText, entryName, portionText, shortDate } from './shared.ts';

export interface RecentEntriesProps {
  recent: FoodRecent;
  today: CivilDate;
  onPick(entry: FoodEntry): void;
  /** The quick rows of the search tab: a "+" after each row. */
  quick?: boolean;
}

export function RecentEntries({ recent, today, onPick, quick = false }: RecentEntriesProps): ReactElement {
  const read = useCallback(() => recent.getRecentEntries(), [recent]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingState rows={3} />;
  if (load.status === 'error') {
    return <ReadError text={readFailureText(load.error)} onRetry={reload} />;
  }
  if (load.value.length === 0) return <EmptyState text={tFoodMarks('food.add.recentNone')} />;
  const names = uniqueNames(load.value.map(entryName));
  return (
    <ul className="food__list" aria-label={tFoodMarks('food.add.recentList')}>
      {load.value.map((entry, index) => (
        <li key={entry.id}>
          <Button
            variant="text"
            onPress={() => onPick(entry)}
            accessibleName={names[index] ?? ''}
            {...(quick ? { icon: 'plus' as const } : {})}
          >
            {entryName(entry)}
          </Button>
          <span className="food__meta">
            {[portionText(entry), energyText(entry.energyValue, entry.energyUnit), shortDate(entry.journalDate, today)]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </li>
      ))}
    </ul>
  );
}
