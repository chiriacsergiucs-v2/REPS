// SCR-010, the weekly volume tile (weekVolumes). The unit is the one saved with the account's equipment, else kg.
// While reading, on a failed read or with no set in either week it draws nothing.
import { useCallback, type ReactElement } from 'react';
import { volumeTileTrend } from '@reps/app-core/today-tiles';
import { formatDecimal } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import { addDays, mondayOf } from '@reps/shared/time';
import { weekVolumes, type StrengthData } from '../../domains/strength/index.ts';
import { StatTile, useLoad } from '../../ui-kit/index.ts';
import { useServices } from '../services.tsx';
import { useToday } from '../use-today.ts';

export function VolumeTile(): ReactElement | null {
  const { account, data } = useServices();
  return account && data.strength ? <Tile key={account.id} strength={data.strength} /> : null;
}

function Tile({ strength }: { strength: StrengthData }): ReactElement | null {
  const { now, data } = useServices();
  const monday = mondayOf(useToday(now, data.zone));
  const [load] = useLoad(
    useCallback(async () => {
      const sessions = await strength.listSessions(addDays(monday, -7), addDays(monday, 6));
      if (!sessions.ok) return sessions;
      const equipment = await strength.equipment();
      if (!equipment.ok) return equipment;
      const unit = equipment.value?.unit ?? 'kg';
      return { ok: true as const, value: { unit, ...weekVolumes(sessions.value, monday, unit) } };
    }, [strength, monday]),
  );
  if (load.status !== 'ready') return null;
  const { current, previous, unit } = load.value;
  if (current === '0' && previous === '0') return null;
  return (
    <StatTile
      label={tS1('today.volume')}
      value={formatDecimal(current)}
      unit={unit}
      trend={volumeTileTrend(current, previous, unit)}
    />
  );
}
