// A strength route whose id is not a uuid (the web's NotFound): the missing-session text and the way back to the workouts.
import { t } from '@ritm/i18n';
import { AppText, Button, Screen } from '@ritm/ui-native';
import { strengthRoutes } from '../routes.ts';

export function StrengthNotFound() {
  return (
    <Screen>
      <AppText variant="title">{t('session.missing')}</AppText>
      <Button variant="secondary" label={t('session.goToWorkouts')} onPress={strengthRoutes.afterFinish} />
    </Screen>
  );
}
