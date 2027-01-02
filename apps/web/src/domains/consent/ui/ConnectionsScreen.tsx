// SCR-030 Connections (F-020, F-021, F-067 entry; UI-D01 as revised): "Antrenorii mei" always; "Clienții mei" once the
// account has a client relationship or a pending invitation; "Invită un client" for every account (D-318). The lists
// are what the database lets this account read (C-CO-07, C-CO-06); the device only splits them by position.
import { useCallback, type ReactElement, type ReactNode } from 'react';
import { t } from '@reps/i18n';
import { tS5 } from '@reps/i18n/screens-s5';
import { tWidgets } from '@reps/i18n/widgets';
import {
  EmptyState,
  HeroImage,
  Icon,
  IconListRow,
  LoadingState,
  useLoad,
  ScreenTitle,
  type IconName,
} from '../../../ui-kit/index.ts';
import type { ConsentData } from '@reps/domain-consent/data';
import { type Connection, sharedCategories } from '@reps/domain-consent/model';
import { Avatar, RetryBlock } from './parts.tsx';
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
  /** Rows to other domains' screens, under the trainers in the drawn order (hrefs and labels ready). */
  links?: ReadonlyArray<ConnectionLink>;
}

export interface ConnectionLink {
  to: string;
  label: string;
  icon?: IconName;
  tone?: 'brand' | 'fresh' | 'accent';
}

const nameOf = (name: string | null, email: string) => name ?? email;

/** CMP-170's text inside the CMP-160 and CMP-161 rows. */
const summary = (c: Connection, perspective: SharingPerspective): string =>
  sharingSummaryText(perspective, sharedCategories(c.grants));

export function ConnectionsScreen(props: ConnectionsScreenProps): ReactElement {
  const { data, hrefs, ClientsSlot, links = [] } = props;
  const [connections, reloadConnections] = useLoad(useCallback(() => data.listMyConnections(), [data]));
  const [pending, reloadPending] = useLoad(useCallback(() => data.listPendingInvitations(), [data]));

  const trainers = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'client') : [];
  const clients = connections.status === 'ready' ? connections.value.filter((c) => c.myPosition === 'trainer') : [];
  const pendingCount = pending.status === 'ready' ? pending.value.length : 0;
  const showClients = clients.length > 0 || pendingCount > 0;

  const clientRow = (c: Connection): ReactElement => (
    <PersonRow
      {...(hrefs.client ? { to: hrefs.client(c.relationshipId) } : {})}
      name={c.clientLabel ?? c.clientName}
      title={c.clientLabel ?? nameOf(c.clientName, c.clientEmail)}
      detail={[c.clientEmail, summary(c, 'trainer')].join(' · ')}
      fresh={clients.indexOf(c) % 2 === 1}
    />
  );

  return (
    <div className="screen consent">
      <div className="card screen-header">
        <div className="screen-header__text">
          <p className="b15-badge">
            <Icon name="people" /> {t('conn.badge')}
          </p>
          <ScreenTitle>{t('conn.title')}</ScreenTitle>
          <p className="consent__hint">{t('conn.intro')}</p>
        </div>
        <HeroImage art="conexiuni" variant="thumb" />
      </div>
      <div className="consent__panes">
        <section className="b15-block" aria-labelledby="connections-trainers">
          <div className="b15-head">
            <h2 id="connections-trainers">{t('conn.myTrainers')}</h2>
            {trainers.length > 0 && hrefs.overview ? <a href={hrefs.overview}>{tS5('overview.open')}</a> : null}
          </div>
          <div className="card">
            {connections.status === 'loading' ? <LoadingState rows={2} /> : null}
            {connections.status === 'error' ? (
              <RetryBlock onRetry={reloadConnections} error={connections.error} />
            ) : null}
            {connections.status === 'ready' && trainers.length === 0 ? (
              <EmptyState text={t('conn.noTrainers')} />
            ) : null}
            {trainers.length > 0 ? (
              <ul className="b15-tiles">
                {trainers.map((c) => (
                  <li key={c.relationshipId} className="b15-tile">
                    <PersonRow
                      to={hrefs.sharing(c.relationshipId)}
                      name={c.trainerName}
                      title={nameOf(c.trainerName, c.trainerEmail)}
                      detail={summary(c, 'client')}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
            <a className="btn btn--secondary consent__link-button" href={hrefs.haveCode}>
              <Icon name="ticket" />
              <span className="btn__label">{t('conn.haveCode')}</span>
            </a>
            {links.length > 0 ? (
              <ul className="list">
                {links.map((link) => (
                  <li key={link.to}>
                    <IconListRow
                      icon={link.icon ?? 'notebook'}
                      {...(link.tone ? { iconTone: link.tone } : {})}
                      to={link.to}
                      label={link.label}
                    />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </section>
        <section className="b15-block" {...(showClients ? { 'aria-labelledby': 'connections-clients' } : {})}>
          {showClients ? (
            <div className="b15-head">
              <h2 id="connections-clients">{t('conn.myClients')}</h2>
              {hrefs.trainerHome ? <a href={hrefs.trainerHome}>{tWidgets('conn.trainerHome')}</a> : null}
            </div>
          ) : null}
          <div className="card">
            {showClients && clients.length === 0 ? <EmptyState text={t('conn.noClients')} /> : null}
            {clients.length > 0 && ClientsSlot ? <ClientsSlot clients={clients} renderClient={clientRow} /> : null}
            {clients.length > 0 && !ClientsSlot ? (
              <ul className="list">
                {clients.map((c) => (
                  <li key={c.relationshipId}>{clientRow(c)}</li>
                ))}
              </ul>
            ) : null}
            <a className="btn btn--primary consent__link-button" href={hrefs.invite}>
              <Icon name="plus" />
              <span className="btn__label">{t('conn.invite')}</span>
            </a>
            {pending.status === 'error' ? <RetryBlock onRetry={reloadPending} error={pending.error} /> : null}
            {pendingCount > 0 ? (
              <div className="b15-tile">
                <IconListRow icon="clock" to={hrefs.pending} label={t('conn.pending', { n: String(pendingCount) })} />
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

/** One person: the initials, the name, a second line and, with a href, the way to their screen. */
function PersonRow({
  to,
  name,
  title,
  detail,
  fresh = false,
}: {
  to?: string;
  name: string | null;
  title: string;
  detail: string;
  fresh?: boolean;
}): ReactElement {
  const body = (
    <>
      <Avatar name={name} fresh={fresh} />
      <span className="row__text">
        <span className="row__title">{title}</span> <span className="row__meta">{detail}</span>
      </span>
      {to ? <Icon name="chevron-right" /> : null}
    </>
  );
  return (
    <div className="row">
      {to ? (
        <a className="row__main" href={to}>
          {body}
        </a>
      ) : (
        <div className="row__main">{body}</div>
      )}
    </div>
  );
}
