// SCR-040 Invite a client (F-020, D-318, D-319): the account's display name (as the client sees it, prefilled, saved only
// when changed; drawn 2027-01-01) and a private label create an invitation; its link and code are shown once (D-410). A create answered from its receipt
// carries no secret, so the screen offers a new link (C-CO-01 → C-CO-02). Retrying an unconfirmed create reuses the
// operation id (one invitation).
import { useRef, useState, type FormEvent, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import {
  Button,
  ConfirmDialog,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
  useFocusWhenLost,
  ScreenTitle,
  HeroImage,
} from '../../../ui-kit/index.ts';
import { newConsentOperationId, type ConsentData } from '@reps/domain-consent/data';
import { InviteLinkPanel } from './InviteLinkPanel.tsx';
import './consent.css';

export interface InviteScreenProps {
  data: ConsentData;
  accountId: AccountId;
  /** The account's stored display name, '' when it has none; null while the profile loads. */
  savedName: string | null;
  /** C-ID-06 through the shell (consent imports no other domain); true when saved. */
  saveName: (name: string) => Promise<boolean>;
  appRoot: string;
  invitationPath: string;
}

type Issued = { invitationId: Uuid; token: string; code: string };
type Reissue = { invitationId: Uuid; baseRevision: number; operationId: OperationId };

export function InviteScreen(props: InviteScreenProps): ReactElement {
  const { data, accountId } = props;
  // null until typed, so the stored name shows as soon as the profile answers.
  const [typedName, setName] = useState<string | null>(null);
  const name = typedName ?? props.savedName ?? '';
  const nameChanged = props.savedName !== null && name.trim() !== props.savedName.trim();
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ name?: string; label?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [withheld, setWithheld] = useState<Uuid | null>(null);
  const [confirming, setConfirming] = useState(false);
  // The new-link request with no answer yet: sent again as it was (same operation id and revision).
  const heldReissue = useRef<Reissue | null>(null);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();

  const discard = useDiscardGuard(!issued && !withheld && (nameChanged || label !== ''));
  const screen = useRef<HTMLDivElement>(null);
  useFocusWhenLost(issued ? 'issued' : withheld ? 'withheld' : 'form', () => {
    const find = (selector: string) => screen.current?.querySelector<HTMLElement>(selector);
    return find('.consent__panel textarea') ?? find('.consent__form button') ?? find('h1');
  });

  const create = async (event?: FormEvent) => {
    event?.preventDefault();
    // Until the profile loads it is unknown whether a name is required, so nothing is sent.
    if (busy || props.savedName === null) return;
    const next: typeof errors = {};
    if (name.trim() === '') next.name = t('invite.nameRequired');
    if (label.trim() === '') next.label = t('invite.labelRequired');
    setErrors(next);
    if (next.name || next.label) return refused();
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrors({ form: t('error.offlineWrite') });
      return;
    }
    setBusy(true);
    if (nameChanged && !(await props.saveName(name.trim()))) {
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
      if ('token' in result.value) setIssued(result.value);
      else setWithheld(result.value.invitationId);
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') return setErrors({ form: t('state.unconfirmed') });
    // Offline after an unconfirmed try sent nothing: the held id stays for the retry.
    if (e.kind !== 'offline' || !operationId) setOperationId(null);
    if (e.kind === 'invalid' && e.field === 'label') {
      setErrors({ label: t('invite.labelRequired') });
      refused();
    } else if (e.kind === 'offline') setErrors({ form: t('error.offlineWrite') });
    else setErrors({ form: t('error.generic') });
  };

  // While an answer is unconfirmed the held operation id stays for the retry, so the fields it sent stay as sent.
  const locked = operationId !== null;

  // C-CO-02 for the invitation of this screen: one whose secret was withheld, or a new link asked for one shown.
  const reissue = async (invitationId: Uuid) => {
    if (busy) return;
    setErrors({});
    setBusy(true);
    let request = heldReissue.current;
    if (request?.invitationId !== invitationId) {
      const list = await data.listPendingInvitations();
      const row = list.ok ? list.value.find((p) => p.id === invitationId) : undefined;
      request = row ? { invitationId, baseRevision: row.revision, operationId: newConsentOperationId() } : null;
      if (list.ok && !row) {
        setBusy(false);
        setErrors({ form: t('pending.gone') });
        return;
      }
    }
    const result = request
      ? await data.reissueInvitation(
          { invitationId, baseRevision: request.baseRevision },
          { operationId: request.operationId, accountId },
        )
      : null;
    setBusy(false);
    const kind = result && !result.ok ? result.error.kind : null;
    heldReissue.current = kind === 'unconfirmed' || kind === 'offline' ? request : null;
    if (result?.ok && 'token' in result.value) {
      setWithheld(null);
      setIssued(result.value);
    } else if (result?.ok) {
      // Answered from the receipt: no secret, so the screen offers another new link.
      setIssued(null);
      setWithheld(invitationId);
    } else
      setErrors({
        form: t(
          kind === 'offline' ? 'error.offlineWrite' : kind === 'unconfirmed' ? 'state.unconfirmed' : 'error.generic',
        ),
      });
  };

  const failure = errors.form ? (
    <p role="alert" className="consent__alert">
      {errors.form}
    </p>
  ) : null;

  return (
    <div ref={screen} className="screen consent consent--form invite">
      <HeroImage art="invita-un-client" variant="thumb" />
      <ScreenTitle>{t('invite.title')}</ScreenTitle>
      {issued ? (
        <>
          <InviteLinkPanel
            token={issued.token}
            code={issued.code}
            appRoot={props.appRoot}
            invitationPath={props.invitationPath}
            onReissue={() => setConfirming(true)}
          />
          {failure}
        </>
      ) : withheld ? (
        <div className="card consent__form">
          <p role="alert">{t('invite.withheld')}</p>
          {failure}
          <Button variant="primary" busy={busy} onPress={() => void reissue(withheld)}>
            {t('pending.reissue')}
          </Button>
        </div>
      ) : (
        <form ref={form} className="card consent__form" noValidate onSubmit={(e) => void create(e)}>
          <TextField
            label={t('invite.displayName')}
            value={name}
            onChange={setName}
            readOnly={locked || props.savedName === null}
            autoComplete="name"
            {...(errors.name ? { error: errors.name } : {})}
          />
          <TextField
            label={t('invite.label')}
            value={label}
            onChange={setLabel}
            readOnly={locked}
            hint={t('invite.labelHint')}
            autoComplete="off"
            {...(errors.label ? { error: errors.label } : {})}
          />
          {failure}
          <Button variant="primary" type="submit" busy={busy} locked={props.savedName === null}>
            {errors.form === t('state.unconfirmed') ? t('action.retry') : t('invite.create')}
          </Button>
        </form>
      )}
      <ConfirmDialog
        open={confirming}
        title={t('pending.reissueConfirm')}
        confirmLabel={t('pending.reissue')}
        cancelLabel={t('action.cancel')}
        tone="neutral"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          if (issued) void reissue(issued.invitationId);
        }}
      />
      {discard}
    </div>
  );
}
