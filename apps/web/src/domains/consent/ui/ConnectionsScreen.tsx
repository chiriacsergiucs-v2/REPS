// SCR-030 Connections (F-020, F-021, F-067 entry; UI-D01 as revised): "Antrenorii mei" always; "Clienții mei" once the
// account has a client relationship or a pending invitation; "Invită un client" for every account (D-318). The lists
// are what the database lets this account read (C-CO-07, C-CO-06); the device only splits them by position.
import { useCallback, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tS5 } from '@reps/i18n/screens-s5';
import { tWidgets } from '@reps/i18n/widgets';
import {
  Card,
  EmptyState,
  HeroImage,
  IconListRow,
  LoadingState,
  useLoad,
  ScreenTitle,
  type IconName,
} from '../../../ui-kit/index.ts';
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
  /** Rows to other domains' screens, in the card of the role they belong to (hrefs and labels ready). */
  trainerLinks?: ReadonlyArray<ConnectionLink>;
  receivedLinks?: ReadonlyArray<ConnectionLink>;
}

export interface ConnectionLink {
  to: string;
  label: string;
  icon?: IconName;
}

const linkRows = (links: ReadonlyArray<ConnectionLink>): ReactElement[] =>
  links.map((link) => (
    <li key={link.to}>
      <IconListRow icon={link.icon ?? 'notebook'} to={link.to} label={link.label} />
    </li>
  ));

const nameOf = (name: string | null, email: string) => name ?? email;

/** CMP-170's text inside the CMP-160 and CMP-161 rows. */
const summary = (c: Connection, perspective: SharingPerspective): string =>
  sharingSummaryText(perspective, sharedCategories(c.grants));

export function ConnectionsScreen(props: ConnectionsScreenProps): ReactElement {
  const { data, hrefs, ClientsSlot, trainerLinks = [], receivedLinks = [] } = props;
  const [connections, reloadConnections] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  const [pending, reloadPending] = useLoad(useCallback(() => data.listPendingInvitations(), [data]));

  const trainers = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'client') : [];
  const clients = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  const pendingCount = pending.status === 'ready' ? pending.value.length : 0;
  const showClients = clients.length > 0 || pendingCount > 0;

  const clientRow = (c: Connection): ReactElement => (
    <IconListRow
      icon="person"
      {...(hrefs.client ? { to: hrefs.client(c.relationshipId) } : {})}
      label={c.clientLabel ?? nameOf(c.clientName, c.clientEmail)}
      detail={[c.clientEmail, summary(c, 'trainer')].join(' · ')}
    />
  );

  return (
    <div className="screen consent">
      <div className="card screen-header">
        <div className="screen-header__text">
          <ScreenTitle>{t('conn.title')}</ScreenTitle>
        </div>
        <HeroImage art="conexiuni" variant="thumb" />
      </div>
      <div className="consent__panes">
        <div className="consent__pane">
          <Card title={t('conn.myTrainers')}>
            {connections.status === 'loading' ? <LoadingState rows={2} /> : null}
            {connections.status === 'error' ? (
              <RetryBlock onRetry={reloadConnections} error={connections.error} />
            ) : null}
            {connections.status === 'ready' && trainers.length === 0 ? (
              <EmptyState text={t('conn.noTrainers')} />
            ) : null}
            <ul className="list">
              {trainers.map((c) => (
                <li key={c.relationshipId}>
                  <IconListRow
                    icon="person"
                    to={hrefs.sharing(c.relationshipId)}
                    label={nameOf(c.trainerName, c.trainerEmail)}
                    detail={summary(c, 'client')}
                  />
                </li>
              ))}
              <li>
                <IconListRow icon="plus" to={hrefs.haveCode} label={t('conn.haveCode')} />
              </li>
            </ul>
          </Card>
          {receivedLinks.length > 0 || (trainers.length > 0 && hrefs.overview) ? (
            <Card title={t('conn.fromTrainer')}>
              <ul className="list">
                {trainers.length > 0 && hrefs.overview ? (
                  <li>
                    <IconListRow icon="lock" to={hrefs.overview} label={tS5('overview.open')} />
                  </li>
                ) : null}
                {linkRows(receivedLinks)}
              </ul>
            </Card>
          ) : null}
        </div>
        <div className="consent__pane">
          {showClients ? (
            <Card title={t('conn.myClients')}>
              {clients.length === 0 ? <EmptyState text={t('conn.noClients')} /> : null}
              {clients.length > 0 && ClientsSlot ? <ClientsSlot clients={clients} renderClient={clientRow} /> : null}
              {clients.length > 0 && !ClientsSlot ? (
                <ul className="list">
                  {clients.map((c) => (
                    <li key={c.relationshipId}>{clientRow(c)}</li>
                  ))}
                </ul>
              ) : null}
            </Card>
          ) : null}
          {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
          {(showClients && hrefs.trainerHome) || pendingCount > 0 || trainerLinks.length > 0 ? (
            <Card title={t('conn.asTrainer')}>
              <ul className="list">
                {showClients && hrefs.trainerHome ? (
                  <li>
                    <IconListRow icon="chart" to={hrefs.trainerHome} label={tWidgets('conn.trainerHome')} />
                  </li>
                ) : null}
                {pendingCount > 0 ? (
                  <li>
                    <IconListRow
                      icon="clock"
                      to={hrefs.pending}
                      label={t('conn.pending', { n: String(pendingCount) })}
                    />
                  </li>
                ) : null}
                {linkRows(trainerLinks)}
              </ul>
            </Card>
          ) : null}
          <a className="btn btn--primary consent__link-button" href={hrefs.invite}>
            <span className="btn__label">{t('conn.invite')}</span>
          </a>
        </div>
      </div>
    </div>
  );
}
