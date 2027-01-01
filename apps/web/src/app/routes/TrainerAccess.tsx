// SCR-010, the trainer-access line (F-141, F-021): who can read the journal now, with the way to change it. It shows
// only server-confirmed shares; while reading, on a failed read or with no share it draws nothing (the Connections
// screen states those).
import { useCallback, type ReactElement } from 'react';
import { tS5 } from '@reps/i18n/screens-s5';
import { sharedCategories } from '@reps/domain-consent';
import { IconListRow, useLoad } from '../../ui-kit/index.ts';
import { href } from '../router.tsx';
import { useServices } from '../services.tsx';

export function TrainerAccess(): ReactElement | null {
  const { account, data } = useServices();
  return account ? <Shares key={account.id} data={data.consent} /> : null;
}

function Shares({ data }: { data: ReturnType<typeof useServices>['data']['consent'] }): ReactElement | null {
  const [connections] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  if (connections.status !== 'ready') return null;
  const shared = connections.value.filter((c) => c.myPosition === 'client' && sharedCategories(c.grants).length > 0);
  if (shared.length === 0) return null;
  return (
    <div className="card">
      <ul className="list">
        {shared.map((c) => (
          <li key={c.relationshipId}>
            <IconListRow
              icon="shield"
              iconTone="accent"
              to={href(`/conexiuni/antrenor/${encodeURIComponent(c.relationshipId)}`)}
              label={tS5('overview.access', { trainer: c.trainerName ?? c.trainerEmail })}
              detail={tS5('overview.manage')}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
