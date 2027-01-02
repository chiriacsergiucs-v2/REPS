// CMP-167 InviteLinkPanel (SCR-040, SCR-041): the link and the code, shown once, as read-only labelled fields so they
// can be selected; copy buttons announce "Copiat" politely; "Trimite…" only where the Web Share API exists. The
// secrets live in this component's props only (never cached, logged or stored, D-410).
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button, TextField } from '../../../ui-kit/index.ts';
import { formatCode, invitationLink } from '@reps/domain-consent/model';
import './consent.css';

export interface InviteLinkPanelProps {
  token: string;
  code: string;
  /** `<origin><base>` of the app, e.g. "https://example.org/REPS". */
  appRoot: string;
  /** The invitation route, `/invitatie`. */
  invitationPath: string;
  /** "Creează un link nou" under the code; the caller asks for confirmation. */
  onReissue?: () => void;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function InviteLinkPanel({
  token,
  code,
  appRoot,
  invitationPath,
  onReissue,
}: InviteLinkPanelProps): ReactElement {
  const link = invitationLink(appRoot, invitationPath, token);
  const shown = formatCode(code);
  const [copied, setCopied] = useState('');
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const [copyFailed, setCopyFailed] = useState(false);
  const onCopy = async (text: string) => {
    setCopied('');
    setCopyFailed(false);
    if (await copy(text)) setCopied(t('invite.copied'));
    else setCopyFailed(true);
  };
  return (
    <div className="card consent__panel">
      <p className="consent__hint">{t('invite.sendHint')}</p>
      <TextField label={t('invite.link')} value={link} onChange={() => undefined} readOnly multiline />
      <div className="btn-group">
        <Button variant="secondary" icon="copy" onPress={() => void onCopy(link)}>
          {t('invite.copyLink')}
        </Button>
        {canShare ? (
          <Button
            variant="secondary"
            icon="share"
            onPress={() => void navigator.share({ url: link }).catch(() => undefined)}
          >
            {t('invite.share')}
          </Button>
        ) : null}
      </div>
      <TextField label={t('invite.code')} value={shown} onChange={() => undefined} readOnly />
      <div className="btn-group btn-group--stack">
        <Button variant="secondary" icon="copy" onPress={() => void onCopy(shown)}>
          {t('invite.copyCode')}
        </Button>
      </div>
      {copyFailed ? (
        <p className="field__error" role="alert">
          {t('invite.copyFailed')}
        </p>
      ) : null}
      {onReissue ? (
        <Button variant="text" onPress={onReissue}>
          {t('pending.reissue')}
        </Button>
      ) : null}
      <p className="visually-hidden" aria-live="polite">
        {copied}
      </p>
    </div>
  );
}
