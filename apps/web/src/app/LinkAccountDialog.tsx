// The question of LinkAccountGate. Choosing the link's account signs the current one out exactly as "Ieși din cont" does
// (its import draft and cached reads go, the workout draft stays, D-453), then signs in to the other one; when that
// fails the app is signed out and says so. Offline nothing is changed: the dialog says it needs a connection.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { clearHeldInvitation } from '../domains/consent/index.ts';
import type { SignInLinkData } from '../domains/identity/index.ts';
import { ConfirmDialog, useToast } from '../ui-kit/index.ts';
import { useRouter } from './router.tsx';
import { PATHS } from './routes.ts';
import { useOnlineStatus, useServices } from './services.tsx';

export interface LinkAccountDialogProps {
  /** The link's account. */
  email: string;
  /** The account in use on this device. */
  current: string;
  link: SignInLinkData;
}

export function LinkAccountDialog({ email, current, link }: LinkAccountDialogProps): ReactElement {
  const { signOut, signedIn } = useServices();
  const online = useOnlineStatus();
  const toast = useToast();
  const { navigate } = useRouter();
  const [open, setOpen] = useState(true);

  const switchAccount = async () => {
    setOpen(false);
    await signOut(() => {
      if (__FEATURE_F_020__) clearHeldInvitation();
    });
    const adopted = await link.accept();
    if (adopted.ok) return signedIn(adopted.value);
    // Said on SCR-001. The route guard alone can miss this: closing the dialog steps the history back, and that step can
    // land after the guard's redirect, leaving a signed-out app on a signed-in route.
    toast.show({ text: t('auth.failed'), tone: 'info' }, { afterNavigation: true });
    navigate(PATHS.signIn, { replace: true });
  };

  return (
    <ConfirmDialog
      open={open}
      title={t('auth.link.title')}
      body={online ? t('auth.link.body', { email, current }) : t('error.offlineAction')}
      confirmLabel={t('auth.link.switch')}
      cancelLabel={t('action.cancel')}
      tone="neutral"
      onConfirm={() => {
        if (online) void switchAccount();
      }}
      onCancel={() => {
        setOpen(false);
        link.decline();
      }}
    />
  );
}
