// The signed-out welcome screen (ADR-032, Task 705): the wordmark, the sign-in heading and the way in and, before an account
// exists, the privacy notice (Legal 4, Task 721).
import { t } from '@reps/i18n';
import { AppText, Button, OfflineBanner, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { PRIVACY_HREF } from '../src/features/routes.ts';
import { useOnline } from '../src/platform/network.ts';

export default function Welcome() {
  const router = useRouter();
  const online = useOnline();
  const theme = useTheme();
  return (
    <Screen scroll>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.space4 }}>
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
