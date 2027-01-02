// SCR-002 Account (F-001): who is signed in, the health consent section and sign-out (the same states as
// apps/web/src/domains/identity/ui/AccountScreen.tsx). The e-mail line comes from the profile read (C-ID-05) and falls
// back to the session's address. Sign-out ends the session on this device and drops the account and every screen holding
// server data (ADR-011). The import and export entries open the Task 709 screens; the appearance section, the privacy notice and About
// entries are Task 721's. The admin entry shows only when the database says the account is an admin (Task 901).
import { t } from '@reps/i18n';
import { AppText, Button, List, ListRow, OfflineBanner, Screen } from '@reps/ui-native';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { useOnline } from '../../platform/network.ts';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { useAccount, useSession } from '../../session/session.tsx';
import {
  FEATURE_F_009,
  FEATURE_F_076,
  FEATURE_F_078,
  FEATURE_F_124,
  FEATURE_F_126,
  FEATURE_F_139,
  FEATURE_F_140,
  FEATURE_F_141,
} from '../feature-constants.ts';
import { CYCLE_HREF, NOTIFICATIONS_HREF } from '../routes.ts';
import {
  ABOUT_HREF,
  ACTIVITIES_HREF,
  ADMIN_HREF,
  EXPORT_HREF,
  FRIENDS_HREF,
  IMPORT_HREF,
  INQUIRIES_HREF,
  MEASUREMENTS_HREF,
  PRIVACY_HREF,
  TRAINER_PROFILE_HREF,
} from '../routes.ts';
import { useLoad } from '../useLoad.ts';
import { AccentSection } from './AccentSection.tsx';
import { AppearanceSection } from './AppearanceSection.tsx';
import { ConsentSection } from './ConsentSection.tsx';
import { RestAlertSetting } from './RestAlertSetting.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';

export function AccountScreen({
  afterWithdrawal,
  setupWizard,
}: {
  afterWithdrawal?: ReactNode;
  /** The setup wizard, shown again from its row (with the health consent); the route passes it in. */
  setupWizard?: (onDone: () => void) => ReactNode;
} = {}) {
  const consent = useHealthConsent();
  const [wizard, setWizard] = useState(false);
  const { identity, signOut } = useSession();
  const account = useAccount();
  const online = useOnline();
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(account.email || null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [admin, setAdmin] = useState(false);
  // Read again on each focus; only an answer changes the row, so a failed refetch keeps a shown one.
  const readAdmin = useCallback(() => identity.isAdmin(), [identity]);
  const [adminLoad] = useLoad(readAdmin);
  if (adminLoad.status === 'ready' && adminLoad.value !== admin) setAdmin(adminLoad.value);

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
      {failed ? <RetryBlock onRetry={() => setAttempt((n) => n + 1)} /> : null}
      {email === null ? <LoadingLine quiet /> : <AppText>{t('account.signedInAs', { email })}</AppText>}
      <ConsentSection afterWithdrawal={afterWithdrawal} />
      <AppearanceSection />
      {FEATURE_F_124 ? <AccentSection /> : null}
      <RestAlertSetting />
      <List>
        <ListRow title={t('nav.connections')} onPress={() => router.navigate('/connections')} />
        {FEATURE_F_139 ? <ListRow title={t('account.social')} onPress={() => router.push(FRIENDS_HREF)} /> : null}
        {FEATURE_F_076 ? (
          <ListRow title={t('account.trainerProfile')} onPress={() => router.push(TRAINER_PROFILE_HREF)} />
        ) : null}
        {FEATURE_F_076 && FEATURE_F_078 ? (
          <ListRow title={t('account.inquiries')} onPress={() => router.push(INQUIRIES_HREF)} />
        ) : null}
        {setupWizard && consent.view.status === 'given' ? (
          <ListRow title={t('onboarding.again')} onPress={() => setWizard(true)} />
        ) : null}
        {FEATURE_F_140 ? <ListRow title={t('account.cycle')} onPress={() => router.push(CYCLE_HREF)} /> : null}
        <ListRow title={t('account.import')} onPress={() => router.push(IMPORT_HREF)} />
        <ListRow title={t('account.export')} onPress={() => router.push(EXPORT_HREF)} />
        {FEATURE_F_009 ? (
          <ListRow title={t('account.notifications')} onPress={() => router.push(NOTIFICATIONS_HREF)} />
        ) : null}
        {FEATURE_F_126 ? (
          <ListRow title={t('activitySource.accountLink')} onPress={() => router.push(ACTIVITIES_HREF)} />
        ) : null}
        {FEATURE_F_141 ? <ListRow title={t('account.body')} onPress={() => router.push(MEASUREMENTS_HREF)} /> : null}
        {admin ? <ListRow title={t('account.admin')} onPress={() => router.push(ADMIN_HREF)} /> : null}
        <ListRow title={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
        <ListRow title={t('legal.aboutLink')} onPress={() => router.push(ABOUT_HREF)} />
      </List>
      <Button label={t('account.signOut')} variant="secondary" disabled={leaving} onPress={() => void leave()} />
      {wizard ? setupWizard?.(() => setWizard(false)) : null}
    </Screen>
  );
}
