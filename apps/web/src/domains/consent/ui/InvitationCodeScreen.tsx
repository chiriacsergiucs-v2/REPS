// SCR-031 Invitation code (F-020, D-319): a typed code becomes the invitation screen on the same path, with the secret
// held in memory and the tab session (UI-D25). The code is read only from this field (TH-048).
import { useState, type FormEvent, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, HeroImage, TextField, useFocusRefusal, ScreenTitle } from '../../../ui-kit/index.ts';
import type { ConsentData } from '@reps/domain-consent/data';
import {
  type InvitationError,
  type InvitationPreview,
  type InvitationSecret,
  readInvitationSecret,
} from '@reps/domain-consent/model';
import './consent.css';

export type Found = { secret: InvitationSecret; preview: InvitationPreview | null; error: InvitationError | null };

export function InvitationCodeScreen({
  data,
  onFound,
}: {
  data: ConsentData;
  onFound: (found: Found) => void;
}): ReactElement {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();
  const refuse = (message: string) => {
    setError(message);
    refused();
  };

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    const secret = readInvitationSecret(null, code);
    if (!secret.ok) {
      refuse(t('code.invalid'));
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      refuse(t('error.offlineAction'));
      return;
    }
    setBusy(true);
    const preview = await data.previewInvitation(secret.value);
    setBusy(false);
    if (preview.ok) {
      onFound({ secret: secret.value, preview: preview.value, error: null });
      return;
    }
    switch (preview.error.kind) {
      case 'invitation_invalid':
        refuse(t('code.invalid'));
        return;
      case 'invitation_expired':
        refuse(t('inv.expired'));
        return;
      case 'own_invitation':
      case 'already_connected':
        onFound({ secret: secret.value, preview: null, error: preview.error });
        return;
      case 'rate_limited':
        refuse(t('auth.tooMany'));
        return;
      case 'offline':
        refuse(t('error.offlineAction'));
        return;
      default:
        refuse(t('error.generic'));
    }
  };

  return (
    <div className="screen consent consent--form invite-code">
      <div className="screen-header screen-header--stacked">
        <div className="screen-header__text">
          <ScreenTitle>{t('code.title')}</ScreenTitle>
        </div>
        <HeroImage art="cod-de-invitatie" variant="banner" />
      </div>
      <form ref={form} className="card consent__form" noValidate onSubmit={(e) => void submit(e)}>
        <TextField
          label={t('code.label')}
          value={code}
          onChange={(v) => {
            setCode(v);
            setError(null);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          {...(error ? { error } : {})}
        />
        <Button variant="primary" type="submit" busy={busy}>
          {t('action.continue')}
        </Button>
      </form>
    </div>
  );
}
