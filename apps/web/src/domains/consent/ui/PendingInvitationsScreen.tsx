// SCR-041 Pending invitations (F-067, BR-043; D-462: each row is labelled Valabilă or Expirată). The list is the
// issuer's own pending rows as the database returns them; "În așteptare" means not yet accepted, never delivered or
// seen (AC-F067-04). Reissue shows the new link once; a row accepted or cancelled elsewhere is removed with
// "Invitația nu mai este în așteptare."; a stale revision refetches the list (RV3-011). Task 123: "Invită un client"
// (SCR-040) under the list sends a new invitation from it; the database returns pending rows only (an accepted one is
// absent) and only the issuer's own (BR-043).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t, formatDay, reissueText } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  StatusTag,
  useToast,
  useLoad,
  useFocusAfterRemoval,
  ScreenTitle,
  HeroImage,
} from '../../../ui-kit/index.ts';
import type { ConsentData } from '@reps/domain-consent/data';
import type { InvitationChangeError, IssuedInvitation, PendingInvitation } from '@reps/domain-consent/model';
import { InviteLinkPanel } from './InviteLinkPanel.tsx';
import { RetryBlock } from './parts.tsx';
import './consent.css';

export interface PendingInvitationsScreenProps {
  data: ConsentData;
  accountId: AccountId;
  appRoot: string;
  invitationPath: string;
  /** SCR-040 Invite a client: a new invitation from the list (Task 123). */
  inviteHref: string;
}

type Ask = { kind: 'reissue' | 'cancel'; row: PendingInvitation };

export function PendingInvitationsScreen(props: PendingInvitationsScreenProps): ReactElement {
  const { data, accountId } = props;
  const toast = useToast();
  const [list, reload] = useLoad(useCallback(() => data.listPendingInvitations(), [data]));
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<Ask | null>(null);
  const [issued, setIssued] = useState<{ rowId: string; token: string; code: string } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  // The row whose reissue was answered from its receipt, which carries no link or code (D-410).
  const [withheld, setWithheld] = useState<string | null>(null);
  const screen = useRef<HTMLDivElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  const heading = () => screen.current?.querySelector<HTMLElement>('h1') ?? null;
  // A new link is the result of the action: its first field takes focus.
  useEffect(() => {
    if (issued) screen.current?.querySelector<HTMLElement>('.consent__panel textarea')?.focus();
  }, [issued]);

  const run = async ({ kind, row }: Ask) => {
    setAsk(null);
    setFailed(null);
    watchRemoval(screen.current?.querySelector(`[data-invitation="${row.id}"]`) ?? null, heading);
    const input = { invitationId: row.id, baseRevision: row.revision };
    // The operation id is kept until a definitive answer (`runWithPending`, BR-019), under the phone's key.
    const result = await runWithPending<unknown, InvitationChangeError>(
      pendingKey(accountId, `consent_${kind}_invitation`, row.id),
      input,
      (operationId) => {
        const opts = { operationId, accountId };
        return kind === 'reissue' ? data.reissueInvitation(input, opts) : data.cancelInvitation(input, opts);
      },
    );
    if (result.ok) {
      const reissued = kind === 'reissue' ? (result.value as IssuedInvitation) : null;
      if (reissued && 'token' in reissued) {
        setIssued({ rowId: reissued.invitationId, token: reissued.token, code: reissued.code });
        setWithheld(null);
      } else if (reissued) {
        setIssued(null); // the link on screen, if any, belongs to an earlier answer
        setWithheld(row.id);
      }
      // A cancelled invitation's link no longer works: it leaves the screen.
      if (kind === 'cancel') setIssued((shown) => (shown?.rowId === row.id ? null : shown));
      reload();
      return;
    }
    const e = result.error;
    if (e.kind === 'not_found' || (e.kind === 'invalid' && e.field === 'status')) {
      setGone((g) => new Set(g).add(row.id));
      toast.show({ text: t('pending.gone'), tone: 'info' });
      reload();
    } else if (e.kind === 'stale_revision') {
      reload();
    } else {
      setFailed(e.kind === 'unconfirmed' ? t('state.unconfirmed') : t('error.generic'));
    }
  };

  const rows = list.status === 'ready' ? list.value.filter((r) => !gone.has(r.id)) : [];
  const withheldRow = rows.find((r) => r.id === withheld);
  return (
    <div ref={screen} className="screen consent">
      <div className="screen-header">
        <div className="screen-header__text">
          <ScreenTitle>{t('pending.title')}</ScreenTitle>
        </div>
        <HeroImage art="cod-de-invitatie" variant="thumb" />
      </div>
      {issued ? (
        <InviteLinkPanel
          token={issued.token}
          code={issued.code}
          appRoot={props.appRoot}
          invitationPath={props.invitationPath}
        />
      ) : null}
      {withheldRow ? (
        <>
          <p>{withheldRow.label}</p>
          <p role="alert">{t('invite.withheld')}</p>
          <Button
            variant="secondary"
            accessibleName={t('a11y.itemAction', { action: t('pending.reissue'), item: withheldRow.label })}
            onPress={() => void run({ kind: 'reissue', row: withheldRow })}
          >
            {t('pending.reissue')}
          </Button>
        </>
      ) : null}
      {failed ? <p role="alert">{failed}</p> : null}
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && rows.length === 0 ? <EmptyState text={t('pending.empty')} /> : null}
      {rows.length > 0 ? (
        <ul className="consent__list consent__pending">
          {rows.map((row) => (
            <li key={row.id} data-invitation={row.id} className="consent__invitation">
              <h2>{row.label}</h2>
              <p className="consent__meta">
                {row.reissueCount > 0
                  ? `${t('pending.meta', { date: formatDay(row.issuedAt) })} · ${reissueText(row.reissueCount)}`
                  : t('pending.meta', { date: formatDay(row.issuedAt) })}
              </p>
              <StatusTag
                tone={row.validity === 'expired' ? 'warn' : 'ok'}
                text={row.validity === 'expired' ? t('pending.expired') : t('pending.valid')}
              />
              <div className="consent__actions consent__actions--stacked">
                <button
                  type="button"
                  className="btn btn--secondary"
                  aria-label={t('pending.reissueFor', { label: row.label })}
                  onClick={() => setAsk({ kind: 'reissue', row })}
                >
                  <span className="btn__label">{t('pending.reissue')}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--danger"
                  aria-label={t('pending.cancelFor', { label: row.label })}
                  onClick={() => setAsk({ kind: 'cancel', row })}
                >
                  <span className="btn__label">{t('pending.cancel')}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <a className="btn btn--secondary consent__link-button" href={props.inviteHref}>
        <span className="btn__label">{t('conn.invite')}</span>
      </a>
      <ConfirmDialog
        open={ask !== null}
        title={
          ask?.kind === 'cancel'
            ? t('pending.cancelConfirm', { label: ask.row.label })
            : ask
              ? t('pending.reissueConfirm')
              : ''
        }
        confirmLabel={ask?.kind === 'cancel' ? t('pending.cancel') : t('pending.reissue')}
        cancelLabel={t('action.cancel')}
        tone={ask?.kind === 'cancel' ? 'danger' : 'neutral'}
        onConfirm={() => {
          if (ask) void run(ask);
        }}
        onCancel={() => setAsk(null)}
      />
    </div>
  );
}
