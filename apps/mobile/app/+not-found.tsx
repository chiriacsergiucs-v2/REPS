// The screen of a path the app does not have (web: SCR-003): the title and a way home. "/" shows the journal when signed
// in and the welcome screen, with its way to sign in, otherwise.
import { t } from '@reps/i18n';
import { AppText, Button, Screen } from '@reps/ui-native';
import { router } from 'expo-router';
import { useSession } from '../src/session/session.tsx';

export default function NotFoundRoute() {
  const { account } = useSession();
  return (
    <Screen scroll>
      <AppText variant="title">{t('notFound.title')}</AppText>
      <Button label={t(account ? 'notFound.home' : 'nav.signIn')} onPress={() => router.replace('/')} />
    </Screen>
  );
}
