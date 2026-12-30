// @reps/domain-consent: the platform-neutral model and data of the consent domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/consent/index.ts.
export type {
  AcceptedConnection,
  Category,
  Circle,
  CircleError,
  CircleEvent,
  CircleKind,
  CircleRoster,
  CirclePermission,
  Connection,
  GrantChangeError,
  GrantState,
  GrantVersion,
  InvitationChangeError,
  InvitationError,
  InvitationPreview,
  InvitationSecret,
  InvitationView,
  IssuedInvitation,
  PendingInvitation,
} from './model/index.ts';
export {
  CATEGORIES,
  CIRCLE_EVENTS_MAX,
  CIRCLE_KINDS,
  circleErrorKey,
  connectionLabel,
  formatCode,
  invitationLink,
  invitationViewKey,
  invitationViewOf,
  inviterName,
  isFinalInvitationError,
  normalizeCode,
  readInvitationSecret,
  sharedCategories,
} from './model/index.ts';
export { consentData, type ConsentData } from './data/index.ts';
export { circleData, type CircleData } from './data/circle.ts';
export { sharingOverviewData, type RecipientGrant, type SharingOverviewData } from './data/overview.ts';
