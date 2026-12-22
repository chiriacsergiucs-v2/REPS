// The notification settings route (SCR-111, Task 898): /settings/notifications.
import { Redirect } from 'expo-router';
import { FEATURE_F_009 } from '../../../src/features/overview/feature-constants.ts';
import { NotificationSettingsScreen } from '../../../src/features/settings/NotificationSettingsScreen.tsx';

export default function Route() {
  return FEATURE_F_009 ? <NotificationSettingsScreen /> : <Redirect href="/account" />;
}
