// The "recent" tab of the add screen on the phone (Task 263, F-102): the last saved entries; a choice opens the copy form.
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
import { energyText, entryName, portionText } from './shared.ts';

const TONES = ['brand', 'fresh', 'accent'] as const;

/** `date` and `meal` are those of the add screen, so the copy keeps them. */
export function RecentEntries({ date, meal }: { date: CivilDate; meal: Uuid | null }) {
  const read = useCallback(() => foodRecent.getRecentEntries(), []);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  if (load.value.length === 0) return <AppText color="muted">{tFoodMarks('food.add.recentNone')}</AppText>;
  // The same food logged again is one suggestion: the newest comes first and is the one kept.
  const rows = new Map<string, { id: Uuid; name: string; meta: string }>();
  for (const entry of load.value) {
    const name = entryName(entry);
    const meta = [portionText(entry), energyText(entry.energyValue, entry.energyUnit)].filter(Boolean).join(' · ');
    const key = [name, meta].join(' · ');
    if (!rows.has(key)) rows.set(key, { id: entry.id, name, meta });
  }
  return (
    <List>
      {[...rows].map(([key, row], index) => (
        <ListRow
          key={row.id}
          icon="bowl"
          iconTone={TONES[index % TONES.length] ?? 'brand'}
          title={row.name}
          subtitle={row.meta}
          trailing={
            <IconButton
              icon="plus"
              label={key}
              onPress={() => foodRoutes.copy(row.id, { date, ...(meal ? { meal } : {}) })}
            />
          }
        />
      ))}
    </List>
  );
}
