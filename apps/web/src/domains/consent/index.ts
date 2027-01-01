// consent web composition (ADR-032, Task 704b): the platform-neutral model and data come from @reps/domain-consent; the screens
// stay here (apps/web/src/domains/consent/ui). Other areas reach consent only through this file or widgets.ts (EN-3).
export * from '@reps/domain-consent';
export {
  clearHeldInvitation,
  dismissAccepted,
  CircleScreen,
  ConnectionBanner,
  FeedingEventScreen,
  ConnectionsScreen,
  MyClientsWidget,
  InvitationEntry,
  InviteScreen,
  PendingInvitationsScreen,
  SharingOverviewScreen,
  SharingScreen,
  SharingSummary,
  type SharingPerspective,
} from './ui/index.ts';
