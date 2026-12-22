// The meal reminders route (SCR-112, Task 898): /settings/reminders.
import { Redirect } from 'expo-router';
import { FEATURE_F_009, FEATURE_F_040 } from '../../../src/features/overview/feature-constants.ts';
import { ReminderSettingsScreen } from '../../../src/features/settings/ReminderSettingsScreen.tsx';

export default function Route() {
  return FEATURE_F_009 && FEATURE_F_040 ? <ReminderSettingsScreen /> : <Redirect href="/account" />;
}
