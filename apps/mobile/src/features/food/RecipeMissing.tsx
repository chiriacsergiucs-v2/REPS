// A recipe that is not one of the owner's, or a route without a readable id (web: NotFound, SCR-003).
import { t } from '@reps/i18n';
import { AppText, Button, Screen } from '@reps/ui-native';
import { foodRoutes } from '../routes.ts';

export function RecipeMissing() {
  return (
    <Screen scroll>
      <AppText variant="title" accessibilityRole="header">
        {t('notFound.title')}
      </AppText>
      <Button variant="secondary" label={t('action.back')} onPress={foodRoutes.back} />
    </Screen>
  );
}
