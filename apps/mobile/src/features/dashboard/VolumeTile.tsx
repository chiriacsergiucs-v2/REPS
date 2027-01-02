// The weekly volume tile of the journal (web: routes/VolumeTile.tsx). The unit is the one saved with the account's
// equipment, else kg. While reading, on a failed read or with no set in either week it draws nothing.
import { volumeTileTrend } from '@reps/app-core/today-tiles';
import { strengthData, weekVolumes } from '@reps/domain-strength';
import { formatDecimal } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import { addDays, mondayOf } from '@reps/shared/time';
import { StatTile } from '@reps/ui-native';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { useLoad } from '../useLoad.ts';

export function VolumeTile({ accountId }: { accountId: string }) {
  const { today } = useJournalContext();
  const monday = mondayOf(today);
  const [load] = useLoad(
    async () => {
      const sessions = await strengthData.listSessions(addDays(monday, -7), addDays(monday, 6));
      if (!sessions.ok) return sessions;
      const equipment = await strengthData.equipment();
      if (!equipment.ok) return equipment;
      const unit = equipment.value?.unit ?? 'kg';
      return { ok: true as const, value: { unit, ...weekVolumes(sessions.value, monday, unit) } };
    },
    { key: `${accountId}|week-volume|${monday}` },
  );
  if (load.status !== 'ready') return null;
  const { current, previous, unit } = load.value;
  if (current === '0' && previous === '0') return null;
  return (
    <View style={{ flexGrow: 1, flexBasis: 140 }}>
      <StatTile
        label={tS1('today.volume')}
        value={formatDecimal(current)}
        unit={unit}
        trend={volumeTileTrend(current, previous, unit)}
      />
    </View>
  );
}
