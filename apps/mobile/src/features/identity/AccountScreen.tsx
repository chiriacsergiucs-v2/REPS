// SCR-002 Account (F-001): who is signed in, the health consent section and sign-out (the same states as
// apps/web/src/domains/identity/ui/AccountScreen.tsx). The e-mail line comes from the profile read (C-ID-05) and falls
// back to the session's address. Sign-out ends the session on this device and drops the account and every screen holding
// server data (ADR-011). The import and export entries open the Task 709 screens; the appearance section, the privacy notice and About
// entries are Task 721's; the admin entry is not in the mobile app yet.
import { t } from '@reps/i18n';
import { AppText, Button, ListRow, OfflineBanner, Screen } from '@reps/ui-native';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { useOnline } from '../../platform/network.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { ABOUT_HREF, EXPORT_HREF, IMPORT_HREF, PRIVACY_HREF } from '../routes.ts';
import { AppearanceSection } from './AppearanceSection.tsx';
import { ConsentSection } from './ConsentSection.tsx';

export function AccountScreen() {
  const { identity, signOut } = useSession();
  const account = useAccount();
  const online = useOnline();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(account.email || null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let live = true;
    void identity.getMyProfile().then((profile) => {
      if (!live) return;
      if (profile.ok) {
        setEmail(profile.value.email);
        setFailed(false);
      } else if (profile.error.kind !== 'offline') {
        setFailed(!account.email);
      }
    });
    return () => {
      live = false;
    };
  }, [identity, account.email, attempt]);

  const leave = useCallback(async () => {
    setLeaving(true);
    await signOut();
  }, [signOut]);

  return (
    <Screen scroll>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <AppText variant="title">{t('account.title')}</AppText>
      {failed ? (
        <>
          <AppText accessibilityRole="alert">{t('error.generic')}</AppText>
          <Button label={t('action.retry')} variant="secondary" onPress={() => setAttempt((n) => n + 1)} />
        </>
      ) : null}
      <AppText>{email === null ? t('state.loading') : t('account.signedInAs', { email })}</AppText>
      <ConsentSection />
      <AppearanceSection />
      <ListRow title={t('account.import')} onPress={() => router.push(IMPORT_HREF)} />
      <ListRow title={t('account.export')} onPress={() => router.push(EXPORT_HREF)} />
      <ListRow title={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
      <ListRow title={t('legal.aboutLink')} onPress={() => router.push(ABOUT_HREF)} />
      <Button label={t('account.signOut')} variant="secondary" disabled={leaving} onPress={() => void leave()} />
    </Screen>
  );
}
