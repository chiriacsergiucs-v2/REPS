// consent public surface (contracts.md §4; F-002, F-003, F-020, F-021, F-067). Other areas reach consent only through
// this file (EN-3).
export type {
  AcceptedConnection,
  Category,
  Connection,
  GrantChangeError,
  GrantState,
  GrantVersion,
  InvitationError,
  InvitationPreview,
  InvitationSecret,
  IssuedInvitation,
  PendingInvitation,
} from './model/index.ts';
export {
  CATEGORIES,
  formatCode,
  invitationLink,
  normalizeCode,
  readInvitationSecret,
  sharedCategories,
} from './model/index.ts';
export { consentData, type ConsentData } from './data/index.ts';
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
