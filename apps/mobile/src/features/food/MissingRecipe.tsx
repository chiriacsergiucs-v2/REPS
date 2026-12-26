// A recipe route whose id is not one of the owner's recipes (the web's NotFound).
import { t } from '@reps/i18n';
import { AppText, BackControl, Screen } from '@reps/ui-native';
import { foodRoutes } from '../routes.ts';

export function MissingRecipe() {
  return (
    <Screen>
      <BackControl label={t('action.back')} onPress={foodRoutes.back} />
      <AppText variant="title" accessibilityRole="header">
        {t('notFound.title')}
      </AppText>
    </Screen>
  );
}
