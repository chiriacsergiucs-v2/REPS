// The "recent" tab of the add screen on the phone (Task 263, F-102): the last saved entries; a choice opens the copy form.
import { foodRecent } from '@reps/domain-food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Icon, useTheme, List, ListRow } from '@reps/ui-native';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { energyText, entryName, portionText, shortDate } from './shared.ts';

/** `date` and `meal` are those of the add screen, so the copy keeps them. */
export function RecentEntries({
  today,
  date,
  meal,
  quick = false,
}: {
  today: CivilDate;
  date: CivilDate;
  meal: Uuid | null;
  /** The "Sugestii rapide" card: a plus beside each. */
  quick?: boolean;
}) {
  const theme = useTheme();
  const read = useCallback(() => foodRecent.getRecentEntries(), []);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  if (load.value.length === 0) return <AppText color="muted">{tFoodMarks('food.add.recentNone')}</AppText>;
  return (
    <List>
      {load.value.map((entry) => (
        <ListRow
          key={entry.id}
          title={entryName(entry)}
          trailing={quick ? <Icon name="plus" color={theme.colors.brand} /> : null}
          subtitle={[
            portionText(entry),
            energyText(entry.energyValue, entry.energyUnit),
            shortDate(entry.journalDate, today),
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => foodRoutes.copy(entry.id, { date, ...(meal ? { meal } : {}) })}
        />
      ))}
    </List>
  );
}
