// The client home dashboard on SCR-010 (F-098, ADR-033, Tasks 757 and 758): the shared host with the client-home
// registry and views, shown for the signed-in account.
import type { ReactElement, ReactNode } from 'react';
import { useServices } from '../services.tsx';
import { CLIENT_HOME_ENABLED, CLIENT_HOME_REGISTRY, CLIENT_HOME_VIEWS, clientHomeTitle } from './client-home.tsx';
import { DashboardHost } from './DashboardHost.tsx';

export function ClientHome({ banner = null }: { banner?: ReactNode }): ReactElement | null {
  const { account } = useServices();
  return account ? (
    <DashboardHost
      key={account.id}
      surface="client_home"
      accountId={account.id}
      registry={CLIENT_HOME_REGISTRY}
      views={CLIENT_HOME_VIEWS}
      enabled={CLIENT_HOME_ENABLED}
      titleOf={clientHomeTitle}
      banner={banner}
    />
  ) : null;
}
