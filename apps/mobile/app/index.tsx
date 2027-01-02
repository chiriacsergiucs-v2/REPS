// "/" (ADR-032, Task 705). Signed out: the welcome screen, with the barbell of the sign-in form at rest (Task 1074), the
// wordmark, the sign-in heading, the way in and, before an account exists, the privacy notice (Legal 4, Task 721). Signed
// in: the journal tab, or the invitation a link brought while signed out, until that screen has been left; the route is
// outside the guards, so "/" resolves in both states.
import { t } from '@reps/i18n';
import { AppText, Button, OfflineBanner, Screen, useTheme } from '@reps/ui-native';
import { Redirect, useRouter } from 'expo-router';
import { View } from 'react-native';
import { landingPending } from '../src/features/consent/held.ts';
import { SignInScene } from '../src/features/identity/SignInScene.tsx';
import { PRIVACY_HREF } from '../src/features/routes.ts';
import { useOnline } from '../src/platform/network.ts';
import { useSession } from '../src/session/session.tsx';

export default function Index() {
  const { account } = useSession();
  return account ? <Redirect href={landingPending() ? '/invitation' : '/journal'} /> : <Welcome />;
}

function Welcome() {
  const router = useRouter();
  const online = useOnline();
  const theme = useTheme();
  return (
    <Screen scroll>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.space4 }}>
        <SignInScene />
        <AppText variant="display" color="focus">
          {t('shell.wordmark')}
        </AppText>
        <AppText variant="title">{t('auth.title')}</AppText>
      </View>
      <Button label={t('nav.signIn')} onPress={() => router.push('/sign-in')} />
      <Button label={t('legal.privacyLink')} variant="secondary" onPress={() => router.push(PRIVACY_HREF)} />
    </Screen>
  );
}
