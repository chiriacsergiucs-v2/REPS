// @reps/domain-consent: the platform-neutral model and data of the consent domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/consent/index.ts.
export type {
  AcceptedConnection,
  Category,
  Connection,
  GrantChangeError,
  GrantState,
  GrantVersion,
  InvitationChangeError,
  InvitationError,
  InvitationPreview,
  InvitationSecret,
  IssuedInvitation,
  PendingInvitation,
} from './model/index.ts';
export {
  CATEGORIES,
  connectionLabel,
  formatCode,
  invitationLink,
  normalizeCode,
  readInvitationSecret,
  sharedCategories,
} from './model/index.ts';
export { consentData, type ConsentData } from './data/index.ts';
