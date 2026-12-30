// SCR-030 Connections (F-020, F-021, F-067 entry; UI-D01 as revised): "Antrenorii mei" always; "Clienții mei" once the
// account has a client relationship or a pending invitation; "Invită un client" for every account (D-318). The lists
// are what the database lets this account read (C-CO-07, C-CO-06); the device only splits them by position.
import { useCallback, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tS5 } from '@reps/i18n/screens-s5';
import { tWidgets } from '@reps/i18n/widgets';
import { EmptyState, ListRow, LoadingState, useLoad, ScreenTitle } from '../../../ui-kit/index.ts';
import type { ConsentData } from '@reps/domain-consent/data';
import { type Connection, sharedCategories } from '@reps/domain-consent/model';
import { RetryBlock } from './parts.tsx';
import { sharingSummaryText, type SharingPerspective } from './SharingSummary.tsx';
import './consent.css';

export interface ConnectionsScreenProps {
  data: ConsentData;
  hrefs: {
    haveCode: string;
    invite: string;
    pending: string;
    sharing: (relationshipId: string) => string;
    /** SCR-137 (F-064); null while that route is not mounted. */
    overview?: string | null;
    /** SCR-069 (F-098); null while that route is not mounted. */
    trainerHome?: string | null;
    /** SCR-042 (F-090); null while that route is not mounted. */
    client: ((relationshipId: string) => string) | null;
  };
  /**
   * Rendered under the list of "Clienții mei" (Task 342: the coaching weekly tag and its filter by tag).
   * The app passes it only when its feature is on; consent imports no other domain, so it arrives as a slot.
   */
  ClientsSlot?: (props: {
    clients: ReadonlyArray<Connection>;
    /** This screen's row of one client: the slot draws it above its own control, so no client is listed twice. */
    renderClient: (client: Connection) => ReactNode;
  }) => ReactElement | null;
}

const nameOf = (name: string | null, email: string) => name ?? email;

/** CMP-170's text inside the CMP-160 and CMP-161 rows. */
const summary = (c: Connection, perspective: SharingPerspective): string =>
  sharingSummaryText(perspective, sharedCategories(c.grants));

export function ConnectionsScreen({ data, hrefs, ClientsSlot }: ConnectionsScreenProps): ReactElement {
  const [connections, reloadConnections] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  const [pending, reloadPending] = useLoad(useCallback(() => data.listPendingInvitations(), [data]));

  const trainers = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'client') : [];
  const clients = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  const pendingCount = pending.status === 'ready' ? pending.value.length : 0;
  const showClients = clients.length > 0 || pendingCount > 0;

  const clientRow = (c: Connection): ReactElement => (
    <ListRow
      {...(hrefs.client ? { to: hrefs.client(c.relationshipId) } : {})}
      title={c.clientLabel ?? nameOf(c.clientName, c.clientEmail)}
      meta={[c.clientEmail, summary(c, 'trainer')].join(' · ')}
    />
  );

  return (
    <div className="screen consent">
      <ScreenTitle>{t('conn.title')}</ScreenTitle>
      <div className="consent__panes">
        <section className="consent__section" aria-labelledby="conn-trainers">
          <h2 id="conn-trainers">{t('conn.myTrainers')}</h2>
          {connections.status === 'loading' ? <LoadingState rows={2} /> : null}
          {connections.status === 'error' ? <RetryBlock onRetry={reloadConnections} error={connections.error} /> : null}
          {connections.status === 'ready' && trainers.length === 0 ? <EmptyState text={t('conn.noTrainers')} /> : null}
          {trainers.length > 0 ? (
            <ul className="consent__list">
              {trainers.map((c) => (
                <li key={c.relationshipId}>
                  <ListRow
                    to={hrefs.sharing(c.relationshipId)}
                    title={nameOf(c.trainerName, c.trainerEmail)}
                    meta={summary(c, 'client')}
                  />
                </li>
              ))}
            </ul>
          ) : null}
          {trainers.length > 0 && hrefs.overview ? (
            <a className="btn btn--secondary consent__link-button" href={hrefs.overview}>
              <span className="btn__label">{tS5('overview.open')}</span>
            </a>
          ) : null}
          <a className="btn btn--secondary consent__link-button" href={hrefs.haveCode}>
            <span className="btn__label">{t('conn.haveCode')}</span>
          </a>
        </section>
        <section className="consent__section" aria-labelledby={showClients ? 'conn-clients' : undefined}>
          {showClients ? (
            <>
              <h2 id="conn-clients">{t('conn.myClients')}</h2>
              {hrefs.trainerHome ? (
                <a className="btn btn--secondary consent__link-button" href={hrefs.trainerHome}>
                  <span className="btn__label">{tWidgets('conn.trainerHome')}</span>
                </a>
              ) : null}
              {clients.length === 0 ? <EmptyState text={t('conn.noClients')} /> : null}
              {clients.length > 0 && ClientsSlot ? <ClientsSlot clients={clients} renderClient={clientRow} /> : null}
              {clients.length > 0 && !ClientsSlot ? (
                <ul className="consent__list">
                  {clients.map((c) => (
                    <li key={c.relationshipId}>{clientRow(c)}</li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
          {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
          <a className="btn btn--secondary consent__link-button" href={hrefs.invite}>
            <span className="btn__label">{t('conn.invite')}</span>
          </a>
          {pendingCount > 0 ? (
            <ListRow to={hrefs.pending} title={t('conn.pending', { n: String(pendingCount) })} />
          ) : null}
        </section>
      </div>
    </div>
  );
}
