// The question of LinkAccountGate. Choosing the link's account signs the current one out exactly as "Ieși din cont" does
// (its import draft and cached reads go, the workout draft stays, D-453), then signs in to the other one; when that
// fails the app is signed out and says so. With no account on the device (ADR-050) there is nothing to sign out. Offline nothing is changed: the dialog says it needs a connection.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { clearHeldInvitation } from '../domains/consent/index.ts';
import type { SignInLinkData } from '../domains/identity/index.ts';
import { afterDialogClosed, ConfirmDialog, useToast } from '../ui-kit/index.ts';
import { useOnlineStatus, useServices } from './services.tsx';

export interface LinkAccountDialogProps {
  /** The link's account. */
  email: string;
  /** The account in use on this device; null when there is none. */
  current: string | null;
  link: SignInLinkData;
}

export function LinkAccountDialog({ email, current, link }: LinkAccountDialogProps): ReactElement {
  const { signOut, signedIn } = useServices();
  const online = useOnlineStatus();
  const toast = useToast();
  const [open, setOpen] = useState(true);

  const signedOut = current === null;
  const switchAccount = async () => {
    if (!signedOut) {
      await signOut(() => {
        if (__FEATURE_F_020__) clearHeldInvitation();
      });
    }
    const adopted = await link.accept();
    if (adopted.ok) signedIn(adopted.value);
    else toast.show({ text: t('auth.link.failed'), tone: 'info' }, { afterNavigation: true });
  };

  return (
    <ConfirmDialog
      open={open}
      title={signedOut ? t('auth.link.openTitle') : t('auth.link.title')}
      body={
        !online
          ? t('error.offlineAction')
          : signedOut
            ? t('auth.link.openBody', { email })
            : t('auth.link.body', { email, current })
      }
      confirmLabel={signedOut ? t('auth.verify') : t('auth.link.switch')}
      cancelLabel={signedOut ? t('auth.link.cancel') : t('action.cancel')}
      tone="neutral"
      onConfirm={() => {
        if (!online) return;
        // The closing dialog steps the history back; signing out first would let that step undo the guard's redirect.
        afterDialogClosed(() => void switchAccount());
        setOpen(false);
      }}
      onCancel={() => {
        setOpen(false);
        link.decline();
      }}
    />
  );
}
