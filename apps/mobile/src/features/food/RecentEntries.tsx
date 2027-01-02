// The "recent" tab of the add screen on the phone (Task 263, F-102): the last saved entries; a choice opens the copy form.
import { recentRows } from '@reps/app-core/food';
import { foodRecent } from '@reps/domain-food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, IconButton, List, ListRow } from '@reps/ui-native';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { entryName } from './shared.ts';

const TONES = ['brand', 'fresh', 'accent'] as const;

/** `date` and `meal` are those of the add screen, so the copy keeps them. */
export function RecentEntries({ date, meal }: { date: CivilDate; meal: Uuid | null }) {
  const read = useCallback(() => foodRecent.getRecentEntries(), []);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  if (load.value.length === 0) return <AppText color="muted">{tFoodMarks('food.add.recentNone')}</AppText>;
  return (
    <List>
      {recentRows(load.value).map(({ entry, meta }, index) => (
        <ListRow
          key={entry.id}
          icon="bowl"
          iconTone={TONES[index % TONES.length] ?? 'brand'}
          title={entryName(entry)}
          subtitle={meta}
          onPress={() => foodRoutes.copy(entry.id, { date, ...(meal ? { meal } : {}) })}
          trailing={
            <IconButton
              icon="plus"
              label={[entryName(entry), meta].join(' · ')}
              onPress={() => foodRoutes.copy(entry.id, { date, ...(meal ? { meal } : {}) })}
            />
          }
        />
      ))}
    </List>
  );
}
