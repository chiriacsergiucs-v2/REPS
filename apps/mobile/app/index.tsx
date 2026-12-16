// The signed-out welcome screen (ADR-032, Task 705): the wordmark, the sign-in heading and the way in. Signed-in routes
// come with the identity screens of Task 707.
import { t } from '@ritm/i18n';
import { AppText, Button, OfflineBanner, Screen, useTheme } from '@ritm/ui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useOnline } from '../src/platform/network.ts';

export default function Welcome() {
  const router = useRouter();
  const online = useOnline();
  const theme = useTheme();
  return (
    <Screen>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.space4 }}>
        <AppText variant="display" color="brand">
          {t('shell.wordmark')}
        </AppText>
        <AppText variant="title">{t('auth.title')}</AppText>
      </View>
      <Button label={t('nav.signIn')} onPress={() => router.push('/sign-in')} />
    </Screen>
  );
}
