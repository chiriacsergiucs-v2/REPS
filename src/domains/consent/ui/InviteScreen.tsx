// SCR-040 Invite a client (F-020, D-318, D-319): a private label (and the account's display name, asked only when it
// has none) creates an invitation; its link and code are shown once (D-410). A create answered from its receipt
// carries no secret, so the screen offers a new link (C-CO-01 → C-CO-02). Retrying an unconfirmed create reuses the
// operation id (one invitation).
import { useState, type FormEvent, type ReactElement, type ReactNode } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import type { AccountId, OperationId, Uuid } from '../../../shared/ids.ts';
import { Button, ErrorState, ErrorSummary, SaveStatus, TextField, type SaveState } from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '../data/index.ts';
import { InviteLinkPanel } from './InviteLinkPanel.tsx';
import { Title } from './parts.tsx';

export interface InviteScreenProps {
  data: ConsentData;
  accountId: AccountId;
  /** True when the account has no display name (asked only then); null while the profile loads. */
  askName: boolean | null;
  /** C-ID-06 through the shell (consent imports no other domain); true when saved. */
  saveName: (name: string) => Promise<boolean>;
  appRoot: string;
  invitationPath: string;
  /** The shell's "Înapoi" control (UI-D22), placed first; the domain cannot import it. */
  back?: ReactNode;
}

type Issued = { token: string; code: string };

export function InviteScreen(props: InviteScreenProps): ReactElement {
  const { data, accountId } = props;
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ name?: string; label?: string; form?: string }>({});
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [withheld, setWithheld] = useState<Uuid | null>(null);

  const create = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setUnconfirmed(false);
    const next: typeof errors = {};
    if (props.askName && name.trim() === '') next.name = t('invite.nameRequired');
    if (label.trim() === '') next.label = t('invite.labelRequired');
    setErrors(next);
    if (next.name || next.label) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrors({ form: t('error.offlineWrite') });
      return;
    }
    setBusy(true);
    if (props.askName && !(await props.saveName(name.trim()))) {
      setBusy(false);
      setErrors({ form: t('error.generic') });
      return;
    }
    const id = operationId ?? newConsentOperationId();
    setOperationId(id);
    const result = await data.createInvitation({ label }, { operationId: id, accountId });
    setBusy(false);
    if (result.ok) {
      setOperationId(null);
      if ('token' in result.value) setIssued({ token: result.value.token, code: result.value.code });
      else setWithheld(result.value.invitationId);
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') {
      setErrors({});
      setUnconfirmed(true);
      return;
    }
    setOperationId(null);
    if (e.kind === 'invalid' && e.field === 'label') setErrors({ label: t('invite.labelRequired') });
    else if (e.kind === 'offline') setErrors({ form: t('error.offlineWrite') });
    else setErrors({ form: t('error.generic') });
  };

  const reissueWithheld = async () => {
    if (!withheld || busy) return;
    setBusy(true);
    const list = await data.listPendingInvitations();
    const row = list.ok ? list.value.find((p) => p.id === withheld) : undefined;
    const result = row
      ? await data.reissueInvitation(
          { invitationId: row.id, baseRevision: row.revision },
          { operationId: newConsentOperationId(), accountId },
        )
      : null;
    setBusy(false);
    if (result?.ok && 'token' in result.value) {
      setWithheld(null);
      setIssued({ token: result.value.token, code: result.value.code });
    } else setErrors({ form: t('error.generic') });
  };

  const save: SaveState = busy
    ? { kind: 'saving' }
    : unconfirmed
      ? { kind: 'unconfirmed', retry: () => void create() }
      : { kind: 'idle' };
  return (
    <div className="screen consent consent--form">
      {props.back}
      <Title>{t('invite.title')}</Title>
      {issued ? (
        <InviteLinkPanel
          token={issued.token}
          code={issued.code}
          appRoot={props.appRoot}
          invitationPath={props.invitationPath}
        />
      ) : withheld ? (
        <div className="consent__form">
          <ErrorState text={t('invite.withheld')} />
          <Button variant="primary" busy={busy} onPress={() => void reissueWithheld()}>
            {t('pending.reissue')}
          </Button>
        </div>
      ) : (
        <form className="consent__form" noValidate onSubmit={(e) => void create(e)}>
          <ErrorSummary
            problems={[
              ...(errors.name ? [{ fieldId: 'invite-name', message: errors.name }] : []),
              ...(errors.label ? [{ fieldId: 'invite-label', message: errors.label }] : []),
            ]}
          />
          {props.askName ? (
            <TextField
              id="invite-name"
              label={t('invite.displayName')}
              value={name}
              onChange={setName}
              autoComplete="name"
              {...(errors.name ? { error: errors.name } : {})}
            />
          ) : null}
          <TextField
            id="invite-label"
            label={t('invite.label')}
            value={label}
            onChange={setLabel}
            hint={t('invite.labelHint')}
            autoComplete="off"
            {...(errors.label ? { error: errors.label } : {})}
          />
          {errors.form ? <ErrorState text={errors.form} /> : null}
          {save.kind === 'idle' ? null : <SaveStatus state={save} />}
          <Button variant="primary" type="submit" busy={busy}>
            {t('invite.create')}
          </Button>
        </form>
      )}
    </div>
  );
}
