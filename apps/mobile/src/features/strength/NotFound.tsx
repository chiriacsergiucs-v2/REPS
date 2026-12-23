// A strength route whose id is not a uuid (the web's NotFound): the missing-session text and the way back to the workouts.
import { t } from '@reps/i18n';
import { AppText, Button, Screen } from '@reps/ui-native';
import { strengthRoutes } from '../routes.ts';

export function StrengthNotFound() {
  return (
    <Screen>
      <Button variant="secondary" label={t('session.goToWorkouts')} onPress={strengthRoutes.afterFinish} />
      <AppText variant="title">{t('session.missing')}</AppText>
    </Screen>
  );
}
