// Care Circle model (Task 390, Epic 173): a circle around a dependent profile, the member's role and permissions, and
// the events recorded for the profile. A profile holds no personal field (child data). Pure: kernel types only (EN-4).
import type { Invalid, NotFound } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

/** The event kinds, which are also the permission categories of a circle. */
/** The events read returns at most this many, newest first. */
export const CIRCLE_EVENTS_MAX = 100;

export const CIRCLE_KINDS = ['feeding', 'nappy'] as const;
export type CircleKind = (typeof CIRCLE_KINDS)[number];

export type CirclePermission = { category: CircleKind; canWrite: boolean };

export type Circle = {
  id: Uuid;
  profileId: Uuid;
  /** Free text set by the guardian; the list of roles is not decided. */
  myRole: string;
  isGuardian: boolean;
  /** The signed-in member's own permissions: one entry is a read grant. */
  permissions: CirclePermission[];
};

export type CircleEvent = {
  id: Uuid;
  kind: CircleKind;
  occurredAt: Instant;
  /** The recorder's role when the event was recorded. */
  recordedRole: string;
  recordedByMe: boolean;
};

/** For the guardian: the other members and the open invitations. */
export type CircleRoster = {
  members: { memberId: Uuid; role: string }[];
  invitations: { invitationId: Uuid; role: string }[];
};

export type CircleError =
  | { kind: 'double_entry' }
  | { kind: 'invitation_invalid' }
  | { kind: 'invitation_expired' }
  | { kind: 'already_connected' };

export type CircleFailure = CircleError | Invalid | NotFound | { kind: string };

export type CircleErrorKey =
  | 'circle.error.doubleEntry'
  | 'circle.error.invitationInvalid'
  | 'circle.error.invitationExpired'
  | 'circle.error.alreadyMember'
  | 'circle.error.role'
  | 'circle.error.permissions'
  | 'circle.error.notFound'
  | 'circle.error.consent'
  | 'circle.error.circlesFull'
  | 'circle.error.membersFull'
  | 'circle.error.occurredAt'
  | 'circle.error.invitationsFull'
  | 'circle.error.offline'
  | 'circle.error.generic';

/** The message key of a typed failure (QG-15): a server error is never shown as its own text. */
export function circleErrorKey(error: { kind: string; field?: string }, action?: 'join'): CircleErrorKey {
  switch (error.kind) {
    case 'double_entry':
      return 'circle.error.doubleEntry';
    case 'invitation_invalid':
      return 'circle.error.invitationInvalid';
    case 'invitation_expired':
      return 'circle.error.invitationExpired';
    case 'already_connected':
      return 'circle.error.alreadyMember';
    case 'consent_required':
      return 'circle.error.consent';
    case 'not_found':
      return 'circle.error.notFound';
    case 'offline':
      return 'circle.error.offline';
    case 'invalid':
      // Creating and joining both answer `circle`: the limit is of child profiles or of members.
      if (error.field === 'circle') return action === 'join' ? 'circle.error.membersFull' : 'circle.error.circlesFull';
      if (error.field === 'occurredAt') return 'circle.error.occurredAt';
      if (error.field === 'invitation') return 'circle.error.invitationsFull';
      if (error.field === 'role') return 'circle.error.role';
      if (error.field === 'permissions') return 'circle.error.permissions';
      return 'circle.error.generic';
    default:
      return 'circle.error.generic';
  }
}
