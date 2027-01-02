// SCR-111 Notification delivery settings (F-009; web: the screen of /setari/notificari): where reminders and digests are
// delivered (e-mail and the in-app prompt, no push) and the way to the meal reminder (F-040). Nothing is stored here.
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import { AppText, BackControl, Card, ListRow, Screen } from '@reps/ui-native';
import { router } from 'expo-router';
import { FEATURE_F_040 } from '../feature-constants.ts';
import { REMINDERS_HREF } from '../routes.ts';
import { settingsBack } from './back.ts';

export function NotificationSettingsScreen() {
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={settingsBack} />
      <AppText accessibilityRole="header" variant="title">
        {tReminders('notifications.title')}
      </AppText>
      <Card>
        <AppText>{tReminders('notifications.intro')}</AppText>
        <AppText>{tReminders('notifications.appWorks')}</AppText>
      </Card>
      {FEATURE_F_040 ? (
        <Card>
          <ListRow title={tReminders('notifications.mealLink')} onPress={() => router.push(REMINDERS_HREF)} />
        </Card>
      ) : null}
    </Screen>
  );
}
