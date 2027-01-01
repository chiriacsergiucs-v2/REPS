// SCR-040 Invite a client (F-020, D-318, D-319): a private label (and the account's display name, asked only when it
// has none) creates an invitation; its link and code are shown once (D-410). A create answered from its receipt
// carries no secret, so the screen offers a new link (C-CO-01 → C-CO-02). Retrying an unconfirmed create reuses the
// operation id (one invitation).
import { useRef, useState, type FormEvent, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import {
  Button,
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
  /** True when the account has no display name (asked only then); null while the profile loads. */
  askName: boolean | null;
  /** C-ID-06 through the shell (consent imports no other domain); true when saved. */
  saveName: (name: string) => Promise<boolean>;
  appRoot: string;
  invitationPath: string;
}

type Issued = { token: string; code: string };

export function InviteScreen(props: InviteScreenProps): ReactElement {
  const { data, accountId } = props;
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ name?: string; label?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const [issued, setIssued] = useState<Issued | null>(null);
  const [withheld, setWithheld] = useState<Uuid | null>(null);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();

  const discard = useDiscardGuard(!issued && !withheld && (name !== '' || label !== ''));
  const screen = useRef<HTMLDivElement>(null);
  useFocusWhenLost(issued ? 'issued' : withheld ? 'withheld' : 'form', () => {
    const find = (selector: string) => screen.current?.querySelector<HTMLElement>(selector);
    return find('.consent__panel textarea') ?? find('.consent__form button') ?? find('h1');
  });

  const create = async (event?: FormEvent) => {
    event?.preventDefault();
    // Until the profile loads it is unknown whether a name is required, so nothing is sent.
    if (busy || props.askName === null) return;
    const next: typeof errors = {};
    if (props.askName && name.trim() === '') next.name = t('invite.nameRequired');
    if (label.trim() === '') next.label = t('invite.labelRequired');
    setErrors(next);
    if (next.name || next.label) return refused();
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

  return (
    <div ref={screen} className="screen consent consent--form">
      <HeroImage art="invita-un-client" variant="banner" />
      <ScreenTitle>{t('invite.title')}</ScreenTitle>
      {issued ? (
        <InviteLinkPanel
          token={issued.token}
          code={issued.code}
          appRoot={props.appRoot}
          invitationPath={props.invitationPath}
        />
      ) : withheld ? (
        <div className="card consent__form">
          <p role="alert">{t('invite.withheld')}</p>
          <Button variant="primary" busy={busy} onPress={() => void reissueWithheld()}>
            {t('pending.reissue')}
          </Button>
        </div>
      ) : (
        <form ref={form} className="card consent__form" noValidate onSubmit={(e) => void create(e)}>
          {props.askName ? (
            <TextField
              label={t('invite.displayName')}
              value={name}
              onChange={setName}
              readOnly={locked}
              autoComplete="name"
              {...(errors.name ? { error: errors.name } : {})}
            />
          ) : null}
          <TextField
            label={t('invite.label')}
            value={label}
            onChange={setLabel}
            readOnly={locked}
            hint={t('invite.labelHint')}
            autoComplete="off"
            {...(errors.label ? { error: errors.label } : {})}
          />
          {errors.form ? (
            <p role="alert" className="consent__alert">
              {errors.form}
            </p>
          ) : null}
          <Button variant="primary" type="submit" busy={busy} locked={props.askName === null}>
            {errors.form === t('state.unconfirmed') ? t('action.retry') : t('invite.create')}
          </Button>
        </form>
      )}
      {discard}
    </div>
  );
}
