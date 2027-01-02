// SCR-033 Sharing with a trainer and SCR-034 its confirmation (F-021, F-002; D-322, BR-024, RV3-011). Each category
// shows the server-confirmed state only: after confirming, the row says "Modificare cerută" until the server answers,
// then the confirmed value is refetched; a failure shows the previous confirmed state with "Modificarea nu a fost
// aplicată — încearcă din nou"; a stale version refetches and says so, sending nothing again. The trainer's next read
// is decided by the database at that request (private.can_read).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { Button, ConfirmDialog, HeroImage, Icon, LoadingState, useLoad, ScreenTitle } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '@reps/domain-consent/data';
import { CATEGORIES, type Category, type Connection, type GrantState } from '@reps/domain-consent/model';
import { categoryName, formatDateTime, stateName } from './format.ts';
import { RetryBlock } from './parts.tsx';
import './consent.css';

export interface SharingScreenProps {
  data: ConsentData;
  accountId: AccountId;
  relationshipId: string;
}

// `unconfirmed` keeps the state asked for, so that a reload that shows it applied clears the mark for good.
type RowState = 'idle' | 'requested' | 'failed' | 'offline' | { unconfirmed: GrantState };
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

export function SharingScreen({ data, accountId, relationshipId }: SharingScreenProps): ReactElement {
  const [connection, reloadConnection] = useLoad(
    useCallback(() => data.getConnection({ relationshipId }), [data, relationshipId]),
  );
  const [history, reloadHistory] = useLoad(
    useCallback(() => data.getGrantHistory({ relationshipId }), [data, relationshipId]),
  );
  const [rows, setRows] = useState<Record<Category, RowState>>({ workouts: 'idle', nutrition: 'idle' });
  const [confirming, setConfirming] = useState<Pending | null>(null);
  const [stale, setStale] = useState(false);
  // What the server answered to a change sent here. It overlays the read until the read reaches that version: a
  // refetch that fails keeps the older read, which must not show as confirmed.
  const [answered, setAnswered] = useState<Partial<Record<Category, { version: number; state: GrantState }>>>({});
  const [announce, setAnnounce] = useState('');
  // The confirmed row loses its button while the change is pending: its group takes focus.
  const [changing, setChanging] = useState<{ category: Category } | null>(null);
  const groups = useRef<Partial<Record<Category, HTMLDivElement | null>>>({});
  useEffect(() => {
    if (changing) groups.current[changing.category]?.focus();
  }, [changing]);

  // A reload that shows the requested state answers the unconfirmed send: the mark is dropped, not just hidden, so a
  // later change of the grant cannot bring it back.
  if (connection.status === 'ready') {
    const applied = CATEGORIES.filter((category) => {
      const row = rows[category];
      return typeof row !== 'string' && row.unconfirmed === connection.value.grants[category].state;
    });
    if (applied.length > 0) setRows((r) => ({ ...r, ...Object.fromEntries(applied.map((c) => [c, 'idle'])) }));
  }

  if (connection.status === 'loading') {
    return (
      <div className="screen consent">
        <LoadingState rows={3} />
      </div>
    );
  }
  if (connection.status === 'error') {
    const notFound = connection.error.kind === 'not_found';
    return (
      <div className="screen consent">
        {notFound ? (
          <ScreenTitle>{t('notFound.title')}</ScreenTitle>
        ) : (
          <RetryBlock onRetry={reloadConnection} error={connection.error} />
        )}
      </div>
    );
  }
  const c: Connection = connection.value;
  if (c.myPosition !== 'client') {
    // Only the owning client changes grants (AC-F002-04; the server refuses the trainer anyway).
    return (
      <div className="screen consent">
        <ScreenTitle>{t('notFound.title')}</ScreenTitle>
      </div>
    );
  }
  const trainer = c.trainerName ?? c.trainerEmail;
  const grantOf = (category: Category) => {
    const read = c.grants[category];
    const answer = answered[category];
    return answer && answer.version > read.version ? answer : read;
  };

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
      { relationshipId: c.relationshipId as Uuid, category, state: to, baseVersion: grantOf(category).version },
      { operationId: newConsentOperationId(), accountId },
    );
    if (result.ok) {
      setAnswered((a) => ({ ...a, [category]: result.value }));
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setAnnounce(`${categoryName(category)}: ${stateName(result.value.state)}`);
    } else if (result.error.kind === 'stale_revision') {
      setRows((r) => ({ ...r, [category]: 'idle' }));
      setStale(true); // announced by its own alert
      setAnnounce('');
    } else {
      const kind = result.error.kind;
      // An unanswered change may still be applied (a revoke is also recorded and resent, D-427), so it is not called
      // "not applied".
      const next: RowState = kind === 'offline' ? 'offline' : kind === 'unconfirmed' ? { unconfirmed: to } : 'failed';
      setRows((r) => ({ ...r, [category]: next }));
      setAnnounce(t(kind === 'unconfirmed' ? 'state.unconfirmed' : 'sharing.failed'));
    }
    reloadConnection();
    reloadHistory();
  };

  return (
    <div className="screen consent b15-sharing">
      <div className="screen-header screen-header--stacked">
        <HeroImage art="partajare-cu-antrenorul" variant="thumb" />
        <div className="screen-header__text">
          <ScreenTitle>{t('sharing.title', { trainer })}</ScreenTitle>
        </div>
      </div>
      <p className="consent__identity">{t('inv.identity', { trainer, email: c.trainerEmail })}</p>
      {stale ? (
        <p role="alert" className="consent__alert">
          {t('sharing.stale')}
        </p>
      ) : null}
      <h2 className="b15-heading">{t('sharing.confirmedLabel')}</h2>
      <div className="consent__grants">
        {CATEGORIES.map((category) => {
          const confirmed = grantOf(category).state;
          const to: GrantState = confirmed === 'shared' ? 'not_shared' : 'shared';
          const row = rows[category];
          const state = typeof row === 'string' ? row : 'unconfirmed';
          return (
            <div
              key={category}
              ref={(el) => {
                groups.current[category] = el;
              }}
              role="group"
              aria-label={categoryName(category)}
              tabIndex={-1}
              className="card"
            >
              <div className="b15-grant">
                <span className={category === 'workouts' ? 'row__icon' : 'row__icon row__icon--fresh'}>
                  <Icon name={category === 'workouts' ? 'dumbbell' : 'utensils'} />
                </span>
                <div className="b15-grant__body">
                  <div className="b15-grant__head">
                    <span className="consent__grant-name">{categoryName(category)}</span>
                    <span className="b15-pill">
                      {state === 'requested' ? t('sharing.requested') : stateName(confirmed)}
                    </span>
                  </div>
                  {state === 'requested' ? null : (
                    <p className="consent__meta">{t(CONFIRM[category][confirmed], { trainer })}</p>
                  )}
                </div>
              </div>
              {state === 'requested' ? null : (
                <Button
                  variant={to === 'shared' ? 'primary' : 'secondary'}
                  onPress={() => setConfirming({ category, to })}
                >
                  {actionLabel(to)}
                </Button>
              )}
              {state === 'unconfirmed' ? <p className="consent__alert">{t('state.unconfirmed')}</p> : null}
              {state === 'failed' ? <p className="consent__alert">{t('sharing.failed')}</p> : null}
              {state === 'offline' ? <p className="consent__alert">{t('error.offlineWrite')}</p> : null}
            </div>
          );
        })}
      </div>
      <p className="consent__hint b15-center">{t('sharing.endHint')}</p>
      <section className="b15-block" aria-labelledby="sharing-history">
        <h2 id="sharing-history" className="b15-heading">
          {t('sharing.history')}
        </h2>
        <div className="card">
          {history.status === 'loading' ? <LoadingState rows={2} /> : null}
          {history.status === 'error' ? <RetryBlock onRetry={reloadHistory} error={history.error} /> : null}
          {history.status === 'ready' && history.value.length === 0 ? <p>{t('sharing.noHistory')}</p> : null}
          {history.status === 'ready' && history.value.length > 0 ? (
            <ul className="consent__history">
              {history.value.map((v) => (
                <li key={v.id} className="b15-grant">
                  <span className={v.state === 'shared' ? 'row__icon' : 'row__icon b15-icon--off'}>
                    <Icon name="history" />
                  </span>
                  <span className="b15-grant__body">
                    {t('sharing.historyRow', {
                      datetime: formatDateTime(v.changedAt),
                      category: categoryName(v.category),
                      state: stateName(v.state),
                    })}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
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
          if (!confirming) return;
          setChanging({ category: confirming.category });
          void send(confirming);
        }}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
