// SCR-031 Invitation code (F-020, D-319): a typed code becomes the invitation screen on the same path, with the secret
// held in memory and the tab session (UI-D25). The code is read only from this field (TH-048).
import { useState, type FormEvent, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { Button, TextField } from '../../../ui-kit/index.ts';
import type { ConsentData } from '../data/index.ts';
import { readInvitationSecret } from '../model/invitation.ts';
import type { InvitationError, InvitationPreview, InvitationSecret } from '../model/types.ts';
import { Title } from './parts.tsx';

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

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    const secret = readInvitationSecret(null, code);
    if (!secret.ok) {
      setError(t('code.invalid'));
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setError(t('error.offlineAction'));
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
        setError(t('code.invalid'));
        return;
      case 'invitation_expired':
        setError(t('inv.expired'));
        return;
      case 'own_invitation':
      case 'already_connected':
        onFound({ secret: secret.value, preview: null, error: preview.error });
        return;
      case 'rate_limited':
        setError(t('auth.tooMany'));
        return;
      case 'offline':
        setError(t('error.offlineAction'));
        return;
      default:
        setError(t('error.generic'));
    }
  };

  return (
    <div className="screen consent consent--form consent--code">
      <Title>{t('code.title')}</Title>
      <form className="consent__form" noValidate onSubmit={(e) => void submit(e)}>
        <TextField
          label={t('code.label')}
          value={code}
          onChange={(v) => {
            setCode(v);
            setError(null);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          {...(error ? { error } : {})}
        />
        <Button variant="primary" type="submit" busy={busy}>
          {t('action.continue')}
        </Button>
      </form>
    </div>
  );
}
