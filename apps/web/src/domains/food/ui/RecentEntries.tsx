// The "recent" tab of the add screen (Task 263, F-102): the owner's last saved entries; a choice opens the copy form.
import { useCallback, type ReactElement } from 'react';
import type { FoodEntry, FoodRecent } from '@reps/domain-food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import {
  Button,
  EmptyState,
  Icon,
  LoadingState,
  readFailureText,
  useLoad,
  uniqueNames,
  ReadError,
} from '../../../ui-kit/index.ts';
import { energyText, entryName, portionText } from './shared.ts';

const TONES = ['', ' row__icon--fresh', ' row__icon--accent'];

export interface RecentEntriesProps {
  recent: FoodRecent;
  onPick(entry: FoodEntry): void;
}

export function RecentEntries({ recent, onPick }: RecentEntriesProps): ReactElement {
  const read = useCallback(() => recent.getRecentEntries(), [recent]);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingState rows={3} />;
  if (load.status === 'error') {
    return <ReadError text={readFailureText(load.error)} onRetry={reload} />;
  }
  if (load.value.length === 0) return <EmptyState text={tFoodMarks('food.add.recentNone')} />;
  // The same food logged again is one suggestion: the newest comes first and is the one kept.
  const rows = new Map<string, { entry: FoodEntry; meta: string }>();
  for (const entry of load.value) {
    const meta = [portionText(entry), energyText(entry.energyValue, entry.energyUnit)].filter(Boolean).join(' · ');
    const key = [entryName(entry), meta].join(' · ');
    if (!rows.has(key)) rows.set(key, { entry, meta });
  }
  const shown = [...rows.values()];
  const names = uniqueNames(shown.map(({ entry }) => entryName(entry)));
  return (
    <ul className="food__quick-list card" aria-label={tFoodMarks('food.add.recentList')}>
      {shown.map(({ entry, meta }, index) => (
        <li key={entry.id}>
          <span className={['row__icon', TONES[index % TONES.length]].join('')}>
            <Icon name="bowl" />
          </span>
          <span className="food__quick-text">
            <span>{entryName(entry)}</span>
            <span className="food__meta">{meta}</span>
          </span>
          <Button variant="secondary" onPress={() => onPick(entry)} accessibleName={names[index] ?? ''}>
            <Icon name="plus" />
          </Button>
        </li>
      ))}
    </ul>
  );
}
