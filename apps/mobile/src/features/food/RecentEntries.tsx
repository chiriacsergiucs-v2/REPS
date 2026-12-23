// The "recent" tab of the add screen on the phone (Task 263, F-102): the last saved entries; a choice opens the copy form.
import { foodRecent } from '@reps/domain-food';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { CivilDate } from '@reps/shared/time';
import { AppText, Button } from '@reps/ui-native';
import { useCallback } from 'react';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { energyText, entryName, portionText, shortDate } from './shared.ts';

export function RecentEntries({ today }: { today: CivilDate }) {
  const read = useCallback(() => foodRecent.getRecentEntries(), []);
  const [load, reload] = useLoad(read);
  if (load.status === 'loading') return <LoadingLine />;
  if (load.status === 'error') return <RetryBlock error={load.error} onRetry={reload} />;
  if (load.value.length === 0) return <AppText color="muted">{tFoodMarks('food.add.recentNone')}</AppText>;
  return (
    <>
      {load.value.map((entry) => (
        <Button
          key={entry.id}
          variant="secondary"
          label={[
            entryName(entry),
            portionText(entry),
            energyText(entry.energyValue, entry.energyUnit),
            shortDate(entry.journalDate, today),
          ]
            .filter(Boolean)
            .join(' · ')}
          onPress={() => foodRoutes.copy(entry.id)}
        />
      ))}
    </>
  );
}
