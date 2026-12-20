// The My clients widget of SCR-069 (F-098, F-090, Task 761): the accepted clients of this account as CMP-161 rows that
// open SCR-042, read through `listMyConnections` (C-CO-07). It reads the relationship list only, never a client's
// journal, so an account with no client makes no client read (UI-D01). Loading, empty and error stay inside the widget
// (AC-F098-06). The empty state offers "Invită un client".
import { useCallback, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { ConsentData } from '@reps/domain-consent/data';
import { sharedCategories } from '@reps/domain-consent/model';
import { EmptyState, ListRow, LoadingState } from '../../../ui-kit/index.ts';
import { RetryBlock } from './parts.tsx';
import { sharingSummaryText } from './SharingSummary.tsx';
import { useLoad } from './useLoad.ts';

export interface MyClientsWidgetProps {
  data: ConsentData;
  hrefs: {
    invite: string;
    /** SCR-042; null while that route is not mounted. */
    client: ((relationshipId: string) => string) | null;
  };
}

export function MyClientsWidget({ data, hrefs }: MyClientsWidgetProps): ReactElement {
  const [connections, reload] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  if (connections.status === 'loading') return <LoadingState rows={2} />;
  if (connections.status === 'error') return <RetryBlock onRetry={reload} error={connections.error} />;
  const clients = connections.value.filter((c) => c.myPosition === 'trainer');
  if (clients.length === 0) {
    return (
      <>
        <EmptyState text={t('conn.noClients')} />
        <a className="btn btn--secondary consent__link-button" href={hrefs.invite}>
          <span className="btn__label">{t('conn.invite')}</span>
        </a>
      </>
    );
  }
  return (
    <ul className="consent__list">
      {clients.map((c) => (
        <li key={c.relationshipId}>
          <ListRow
            {...(hrefs.client ? { to: hrefs.client(c.relationshipId) } : {})}
            title={c.clientLabel ?? c.clientName ?? c.clientEmail}
            meta={[c.clientEmail, sharingSummaryText('trainer', sharedCategories(c.grants))].join(' · ')}
          />
        </li>
      ))}
    </ul>
  );
}
