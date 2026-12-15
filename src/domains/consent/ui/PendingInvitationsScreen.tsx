// SCR-041 Pending invitations (F-067, BR-043; D-462: each row is labelled Valabilă or Expirată). The list is the
// issuer's own pending rows as the database returns them; "În așteptare" means not yet accepted, never delivered or
// seen (AC-F067-04). Reissue shows the new link once; a row accepted or cancelled elsewhere is removed with
// "Invitația nu mai este în așteptare."; a stale revision refetches the list (RV3-011). Task 123: "Invită un client"
// (SCR-040) under the list sends a new invitation from it; the database returns pending rows only (an accepted one is
// absent) and only the issuer's own (BR-043).
import { useCallback, useState, type ReactElement, type ReactNode } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import type { AccountId } from '../../../shared/ids.ts';
import { ConfirmDialog, EmptyState, ErrorState, LoadingState, StatusTag, useToast } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '../data/index.ts';
import type { PendingInvitation } from '../model/types.ts';
import { formatDay, reissueText } from './format.ts';
import { InviteLinkPanel } from './InviteLinkPanel.tsx';
import { RetryBlock, Title } from './parts.tsx';
import { useLoad } from './useLoad.ts';

export interface PendingInvitationsScreenProps {
  data: ConsentData;
  accountId: AccountId;
  appRoot: string;
  invitationPath: string;
  /** The shell's "Înapoi" control (UI-D22), placed first; the domain cannot import it. */
  back?: ReactNode;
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
  const [issued, setIssued] = useState<{ label: string; token: string; code: string } | null>(null);
  const [failed, setFailed] = useState<Ask | null>(null);

  const run = async ({ kind, row }: Ask) => {
    setAsk(null);
    setFailed(null);
    const opts = { operationId: newConsentOperationId(), accountId };
    const input = { invitationId: row.id, baseRevision: row.revision };
    const result =
      kind === 'reissue' ? await data.reissueInvitation(input, opts) : await data.cancelInvitation(input, opts);
    if (result.ok) {
      if (kind === 'reissue' && result.value && 'token' in result.value) {
        setIssued({ label: row.label, token: result.value.token, code: result.value.code });
      }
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
      setFailed({ kind, row });
    }
  };

  const rows = list.status === 'ready' ? list.value.filter((r) => !gone.has(r.id)) : [];
  return (
    <div className="screen consent">
      {props.back}
      <Title>{t('pending.title')}</Title>
      {issued ? (
        <InviteLinkPanel
          token={issued.token}
          code={issued.code}
          appRoot={props.appRoot}
          invitationPath={props.invitationPath}
        />
      ) : null}
      {failed ? <ErrorState onRetry={() => void run(failed)} /> : null}
      {list.status === 'loading' ? <LoadingState rows={3} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} /> : null}
      {list.status === 'ready' && rows.length === 0 ? <EmptyState text={t('pending.empty')} /> : null}
      {rows.length > 0 ? (
        <ul className="consent__list consent__pending">
          {rows.map((row) => (
            <li key={row.id} className="card consent__invitation">
              <h2>{row.label}</h2>
              <p className="consent__meta">
                {row.reissueCount > 0
                  ? `${t('pending.meta', { date: formatDay(row.issuedAt) })} · ${reissueText(row.reissueCount)}`
                  : t('pending.meta', { date: formatDay(row.issuedAt) })}
              </p>
              <div className="consent__tags">
                <StatusTag tone="neutral" text={t('pending.status')} />
                <StatusTag
                  tone={row.validity === 'expired' ? 'warn' : 'ok'}
                  text={row.validity === 'expired' ? t('pending.expired') : t('pending.valid')}
                />
              </div>
              <div className="consent__actions">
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
                  className="btn btn--secondary"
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
