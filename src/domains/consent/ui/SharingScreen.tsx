// SCR-033 Sharing with a trainer and SCR-034 its confirmation (F-021, F-002; D-322, BR-024, RV3-011). Each category
// shows the server-confirmed state only: after confirming, the row says "Modificare cerută" until the server answers,
// then the confirmed value is refetched; a failure shows the previous confirmed state with "Modificarea nu a fost
// aplicată — încearcă din nou"; a stale version refetches and says so, sending nothing again. The trainer's next read
// is decided by the database at that request (private.can_read).
import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { Button, ConfirmDialog, ErrorState, FieldError, LoadingState, StatusTag } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '../data/index.ts';
import { CATEGORIES, type Category, type Connection, type GrantState } from '../model/types.ts';
import { categoryName, formatDateTime, stateName } from './format.ts';
import { RetryBlock, Title } from './parts.tsx';
import { useLoad } from './useLoad.ts';

export interface SharingScreenProps {
  data: ConsentData;
  accountId: AccountId;
  relationshipId: string;
  /** The shell's "Înapoi" control (UI-D22), placed first; the domain cannot import it. */
  back?: ReactNode;
}

type RowState = 'idle' | 'requested' | 'failed' | 'offline';
type Pending = { category: Category; to: GrantState };

const CONFIRM: Record<
  Category,
  Record<
    GrantState,
    | 'sharing.confirmShareWorkouts'
    | 'sharing.confirmRevokeWorkouts'
    | 'sharing.confirmShareFood'
    | 'sharing.confirmRevokeFood'
  >
> = {
  workouts: { shared: 'sharing.confirmShareWorkouts', not_shared: 'sharing.confirmRevokeWorkouts' },
  nutrition: { shared: 'sharing.confirmShareFood', not_shared: 'sharing.confirmRevokeFood' },
};

const actionLabel = (to: GrantState) => (to === 'shared' ? t('sharing.share') : t('sharing.revoke'));

export function SharingScreen({ data, accountId, relationshipId, back }: SharingScreenProps): ReactElement {
  const [connection, reloadConnection] = useLoad(
    useCallback(() => data.getConnection({ relationshipId }), [data, relationshipId]),
  );
  const [history, reloadHistory] = useLoad(
    useCallback(() => data.getGrantHistory({ relationshipId }), [data, relationshipId]),
  );
  const [rows, setRows] = useState<Record<Category, RowState>>({ workouts: 'idle', nutrition: 'idle' });
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [stale, setStale] = useState(false);
  const [announce, setAnnounce] = useState('');

  if (connection.status === 'loading') {
    return (
      <div className="screen consent">
        {back}
        <LoadingState rows={1} variant="title" />
        <LoadingState rows={3} />
      </div>
    );
  }
  if (connection.status === 'error') {
    const notFound = connection.error.kind === 'not_found';
    return (
      <div className="screen consent">
        {back}
        <Title>{notFound ? t('notFound.title') : t('conn.title')}</Title>
        {notFound ? null : <RetryBlock onRetry={reloadConnection} />}
      </div>
    );
  }
  const c: Connection = connection.value;
  if (c.myPosition !== 'client') {
    // Only the owning client changes grants (AC-F002-04; the server refuses the trainer anyway).
    return (
      <div className="screen consent">
        {back}
        <Title>{t('notFound.title')}</Title>
      </div>
    );
  }
  const trainer = c.trainerName ?? c.trainerEmail;

  const send = async ({ category, to }: Pending) => {
    setConfirming(null);
    setStale(false);
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setRows((r) => ({ ...r, [category]: 'offline' }));
      return;
    }
    setRows((r) => ({ ...r, [category]: 'requested' }));
    setAnnounce(t('sharing.requested'));
    const result = await data.changeGrant(
      { relationshipId: c.relationshipId as Uuid, category, state: to, baseVersion: c.grants[category].version },
      { operationId: newConsentOperationId(), accountId },
    );
    if (result.ok) {
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setAnnounce(`${categoryName(category)}: ${stateName(result.value.state)}`);
    } else if (result.error.kind === 'stale_revision') {
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setStale(true); // announced by its own alert
      setAnnounce('');
    } else {
      setRows((r) => ({ ...r, [category]: result.error.kind === 'offline' ? 'offline' : 'failed' }));
      setAnnounce(t('sharing.failed'));
    }
    reloadConnection();
    reloadHistory();
  };

  return (
    <div className="screen consent">
      {back}
      <Title>{t('sharing.title', { trainer })}</Title>
      <p className="consent__identity">{t('inv.identity', { trainer, email: c.trainerEmail })}</p>
      {stale ? <ErrorState text={t('sharing.stale')} /> : null}
      <section className="card" aria-labelledby="sharing-confirmed">
        <p id="sharing-confirmed" className="consent__label">
          {t('sharing.confirmedLabel')}
        </p>
        <div className="consent__grants">
          {CATEGORIES.map((category) => {
            const confirmed = c.grants[category].state;
            const to: GrantState = confirmed === 'shared' ? 'not_shared' : 'shared';
            const state = rows[category];
            return (
              <div key={category} role="group" aria-label={categoryName(category)} className="consent__grant">
                <div className="consent__grant-info">
                  <span className="consent__grant-name">{categoryName(category)}</span>
                  {state === 'requested' ? (
                    <StatusTag tone="info" icon="clock" text={t('sharing.requested')} />
                  ) : (
                    <StatusTag
                      tone={confirmed === 'shared' ? 'ok' : 'neutral'}
                      {...(confirmed === 'shared' ? { icon: 'check' as const } : {})}
                      text={stateName(confirmed)}
                    />
                  )}
                </div>
                {state === 'requested' ? null : (
                  <Button variant="secondary" onPress={() => setConfirming({ category, to })}>
                    {actionLabel(to)}
                  </Button>
                )}
                {state === 'failed' ? (
                  <FieldError id={'sharing-'.concat(category, '-failed')} message={t('sharing.failed')} />
                ) : null}
                {state === 'offline' ? (
                  <FieldError id={'sharing-'.concat(category, '-offline')} message={t('error.offlineWrite')} />
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="consent__hint">{t('sharing.endHint')}</p>
      </section>
      <section className="card" aria-labelledby="sharing-history">
        <h2 id="sharing-history">{t('sharing.history')}</h2>
        {history.status === 'loading' ? <LoadingState rows={2} /> : null}
        {history.status === 'error' ? <RetryBlock onRetry={reloadHistory} /> : null}
        {history.status === 'ready' && history.value.length === 0 ? <p>{t('sharing.noHistory')}</p> : null}
        {history.status === 'ready' && history.value.length > 0 ? (
          <ul className="consent__history">
            {history.value.map((v) => (
              <li key={v.id}>
                {t('sharing.historyRow', {
                  datetime: formatDateTime(v.changedAt),
                  category: categoryName(v.category),
                  state: stateName(v.state),
                })}
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>
      <ConfirmDialog
        open={confirming !== null}
        title={confirming ? t(CONFIRM[confirming.category][confirming.to], { trainer }) : ''}
        confirmLabel={confirming ? actionLabel(confirming.to) : ''}
        cancelLabel={t('action.cancel')}
        tone={confirming?.to === 'not_shared' ? 'danger' : 'neutral'}
        onConfirm={() => {
          if (confirming) void send(confirming);
        }}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
