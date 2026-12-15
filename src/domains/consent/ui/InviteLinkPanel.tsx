// CMP-167 InviteLinkPanel (SCR-040, SCR-041): the link and the code, shown once, as read-only labelled fields so they
// can be selected; copy buttons show the toast "Copiat" (a polite live region); "Trimite…" only where the Web Share API
// exists. The
// secrets live in this component's props only (never cached, logged or stored, D-410).
import type { ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { Button, TextField, useToast } from '../../../ui-kit/index.ts';
import { formatCode, invitationLink } from '../model/invitation.ts';

export interface InviteLinkPanelProps {
  token: string;
  code: string;
  /** `<origin><base>` of the app, e.g. "https://example.org/RitM". */
  appRoot: string;
  /** The invitation route, `/invitatie`. */
  invitationPath: string;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function InviteLinkPanel({ token, code, appRoot, invitationPath }: InviteLinkPanelProps): ReactElement {
  const link = invitationLink(appRoot, invitationPath, token);
  const shown = formatCode(code);
  const toast = useToast();
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const onCopy = async (text: string) => {
    if (await copy(text)) toast.show({ text: t('invite.copied'), tone: 'ok' });
  };
  return (
    <div className="consent__panel">
      <TextField label={t('invite.link')} value={link} onChange={() => undefined} readOnly multiline />
      <div className="consent__actions">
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
      <div className="consent__actions">
        <Button variant="secondary" icon="copy" onPress={() => void onCopy(shown)}>
          {t('invite.copyCode')}
        </Button>
      </div>
      <p className="consent__hint">{t('invite.sendHint')}</p>
    </div>
  );
}
