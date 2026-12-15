// SCR-030 Connections (F-020, F-021, F-067 entry; UI-D01 as revised): "Antrenorii mei" always; "Clienții mei" once the
// account has a client relationship or a pending invitation; "Invită un client" for every account (D-318). The lists
// are what the database lets this account read (C-CO-07, C-CO-06); the device only splits them by position.
import { useCallback, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { EmptyState, ListRow, LoadingState } from '../../../ui-kit/index.ts';
import type { ConsentData } from '../data/index.ts';
import { sharedCategories } from '../model/sharing.ts';
import type { Connection } from '../model/types.ts';
import { RetryBlock, Title } from './parts.tsx';
import { sharingSummaryText, type SharingPerspective } from './SharingSummary.tsx';
import { useLoad } from './useLoad.ts';

export interface ConnectionsScreenProps {
  data: ConsentData;
  hrefs: {
    haveCode: string;
    invite: string;
    pending: string;
    sharing: (relationshipId: string) => string;
    /** SCR-042 (F-090); null while that route is not mounted. */
    client: ((relationshipId: string) => string) | null;
  };
}

const nameOf = (name: string | null, email: string) => name ?? email;

/** CMP-170's text inside the CMP-160 and CMP-161 rows. */
const summary = (c: Connection, perspective: SharingPerspective): string =>
  sharingSummaryText(perspective, sharedCategories(c.grants));

export function ConnectionsScreen({ data, hrefs }: ConnectionsScreenProps): ReactElement {
  const [connections, reloadConnections] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  const [pending, reloadPending] = useLoad(useCallback(() => data.listPendingInvitations(), [data]));

  const trainers = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'client') : [];
  const clients = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  const pendingCount = pending.status === 'ready' ? pending.value.length : 0;
  const showClients = clients.length > 0 || pendingCount > 0;

  return (
    <div className="screen consent">
      <Title>{t('conn.title')}</Title>
      <div className="consent__panes">
        <section className="consent__section" aria-labelledby="conn-trainers">
          <h2 id="conn-trainers">{t('conn.myTrainers')}</h2>
          {connections.status === 'loading' ? <LoadingState rows={2} /> : null}
          {connections.status === 'error' ? <RetryBlock onRetry={reloadConnections} /> : null}
          {connections.status === 'ready' && trainers.length === 0 ? (
            <EmptyState
              text={t('conn.noTrainers')}
              action={
                <a className="btn btn--secondary consent__link-button" href={hrefs.haveCode}>
                  <span className="btn__label">{t('conn.haveCode')}</span>
                </a>
              }
            />
          ) : null}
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
          {connections.status !== 'ready' || trainers.length > 0 ? (
            <a className="btn btn--secondary consent__link-button" href={hrefs.haveCode}>
              <span className="btn__label">{t('conn.haveCode')}</span>
            </a>
          ) : null}
        </section>
        <section className="consent__section" aria-labelledby={showClients ? 'conn-clients' : undefined}>
          {showClients ? (
            <>
              <h2 id="conn-clients">{t('conn.myClients')}</h2>
              {connections.status === 'loading' ? <LoadingState rows={2} /> : null}
              {connections.status === 'ready' && clients.length === 0 ? (
                <EmptyState
                  text={t('conn.noClients')}
                  action={
                    <a className="btn btn--secondary consent__link-button" href={hrefs.invite}>
                      <span className="btn__label">{t('conn.invite')}</span>
                    </a>
                  }
                />
              ) : null}
              {clients.length > 0 ? (
                <ul className="consent__list">
                  {clients.map((c) => (
                    <li key={c.relationshipId}>
                      <ListRow
                        {...(hrefs.client ? { to: hrefs.client(c.relationshipId) } : {})}
                        title={c.clientLabel ?? nameOf(c.clientName, c.clientEmail)}
                        meta={[c.clientEmail, summary(c, 'trainer')].join(' · ')}
                      />
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          ) : null}
          {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} /> : null}
          {!showClients || connections.status !== 'ready' || clients.length > 0 ? (
            <a className="btn btn--secondary consent__link-button" href={hrefs.invite}>
              <span className="btn__label">{t('conn.invite')}</span>
            </a>
          ) : null}
          {pendingCount > 0 ? (
            <ListRow to={hrefs.pending} title={t('conn.pending', { n: String(pendingCount) })} />
          ) : null}
        </section>
      </div>
    </div>
  );
}
