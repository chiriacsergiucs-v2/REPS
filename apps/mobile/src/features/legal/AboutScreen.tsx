// SCR-059 About (ADR-027, WP-083, Task 721): the app, this build and the data controller's name, CUI and Reg. Com. number
// from the build settings, with a link to the privacy notice (SCR-058); the same text keys as
// apps/web/src/app/legal/About.tsx. Open signed in and signed out.
import { t } from '@reps/i18n';
import { AppText, BackControl, Card, ListRow, Screen, useTheme } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { config } from '../../platform/config.ts';
import { buildSha, controller } from '../../platform/controller.ts';
import { PRIVACY_HREF } from '../routes.ts';
import { useLegalBack } from './useLegalBack.ts';
import { ControllerDetails } from './ControllerDetails.tsx';

export function AboutScreen() {
  const router = useRouter();
  const theme = useTheme();
  const back = useLegalBack();
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title" accessibilityRole="header">
        {t('legal.about.title')}
      </AppText>
      <Card>
        <View style={{ gap: theme.spacing.space2 }}>
          <AppText variant="caption" color="muted">
            {t('legal.about.app')}
          </AppText>
          <AppText>{t('legal.about.appName')}</AppText>
          <AppText variant="caption" color="muted">
            {t('legal.about.build')}
          </AppText>
          <AppText>
            {t('legal.about.buildValue', { build: String(config.clientBuild), sha: buildSha.slice(0, 12) })}
          </AppText>
        </View>
      </Card>
      <Card>
        <AppText accessibilityRole="header">{t('legal.about.controller')}</AppText>
        <ControllerDetails controller={controller} />
      </Card>
      <Card>
        <AppText accessibilityRole="header">{t('legal.about.sources')}</AppText>
        <AppText>{t('legal.about.sourcesFood')}</AppText>
        <AppText>{t('legal.about.sourcesExercises')}</AppText>
      </Card>
      <ListRow title={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
    </Screen>
  );
}
