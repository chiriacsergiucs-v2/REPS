// identity web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-identity; the screens
// stay here (apps/web/src/domains/identity/ui). Other areas reach identity only through this file (EN-3).
export * from '@reps/domain-identity';
export {
  AccentSection,
  AccountScreen,
  AdminScreen,
  ConsentScreen,
  NotificationSettingsScreen,
  ReminderSettingsScreen,
  SignInScreen,
  type AccountLink,
} from './ui/index.ts';
