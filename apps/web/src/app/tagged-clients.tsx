// SCR-030 weekly tag panel (Task 342, PF-131): consent's connections screen with coaching's tagged client list.
import type { ReactElement, ReactNode } from 'react';
import { coachingWeekTags } from '@reps/domain-coaching';
import { civilDateAt, deviceZone, mondayOf } from '@reps/shared/time';
import { ClientsList } from '../domains/coaching/widgets.ts';
import type { Connection } from '../domains/consent/index.ts';
import { useServices } from './services.tsx';

/** Mounted only with F-090. */
export function TaggedClients({
  clients,
  renderClient,
}: {
  clients: ReadonlyArray<Connection>;
  renderClient: (client: Connection) => ReactNode;
}): ReactElement | null {
  const { account, now } = useServices();
  if (!account) return null;
  return (
    <ClientsList
      clients={clients}
      renderClient={renderClient}
      tags={coachingWeekTags}
      accountId={account.id}
      thisWeek={mondayOf(civilDateAt(now(), deviceZone()))}
    />
  );
}
