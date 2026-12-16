// consent web composition (ADR-032, Task 704b): the platform-neutral model and data come from @ritm/domain-consent; the screens
// stay here (apps/web/src/domains/consent/ui). Other areas reach consent only through this file (EN-3).
export * from '@ritm/domain-consent';
export {
  clearHeldInvitation,
  ConnectionBanner,
  ConnectionsScreen,
  InvitationEntry,
  InviteScreen,
  PendingInvitationsScreen,
  SharingScreen,
  SharingSummary,
  type SharingPerspective,
} from './ui/index.ts';
