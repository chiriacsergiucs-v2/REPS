// measurement model types (Task 115, was PT-040; PF-099, F-013; ADR-016, BR-044, data-model.md §4.2, §6.5). The shape
// of a pilot event and of a gap row as the operator reads them. An event holds ids, a type, a time and whitelisted
// attributes only: there is no field for note text, load, reps or energy values (BR-044, AC 3). Pure: no React, no
// backend SDK (EN-4).
import type { Denied, Transport, Unauthenticated } from '../../../shared/errors.ts';
import type { Uuid } from '../../../shared/ids.ts';
import type { Instant } from '../../../shared/time.ts';

/** The event types the `measurement_events` check constraint accepts (migration 20261209000200). */
export const PILOT_EVENT_TYPES = [
  'account_created',
  'invitation_issued',
  'invitation_reissued',
  'invitation_cancelled',
  'invitation_opened',
  'invitation_accepted',
  'grant_changed',
  'food_entry_created',
  'workout_session_confirmed',
  'note_published',
  'note_publication_denied',
  'note_displayed',
  'comment_saved',
  'import_batch_confirmed',
  'export_downloaded',
  'account_deleted',
] as const;
export type PilotEventType = (typeof PILOT_EVENT_TYPES)[number];

/** The only attribute keys an event may carry (`measurement_events_attrs_whitelist`; data-model.md §4.2). */
export const PILOT_ATTR_KEYS = [
  'route',
  'elapsed_ms',
  'category',
  'state',
  'sharing_state',
  'row_count',
  'imported_count',
  'duplicate_count',
  'unresolved_count',
] as const;
export type PilotAttrKey = (typeof PILOT_ATTR_KEYS)[number];
/** A value is a scalar; the repository does not say more about the value types, so a nested value is refused. */
export type PilotAttrValue = string | number | boolean;
export type PilotAttrs = Partial<Record<PilotAttrKey, PilotAttrValue>>;

/** The id columns of `measurement_events`, each a uuid or null. */
export const PILOT_ID_FIELDS = [
  'actorId',
  'clientId',
  'trainerId',
  'relationshipId',
  'invitationId',
  'sessionId',
  'noteId',
  'commentId',
  'entryId',
  'batchId',
  'grantVersionId',
] as const;
export type PilotIdField = (typeof PILOT_ID_FIELDS)[number];

export type PilotEvent = { id: number; eventType: PilotEventType; occurredAt: Instant; attrs: PilotAttrs } & Record<
  PilotIdField,
  Uuid | null
>;

/** One row of the operator view `measurement_event_gaps`: business rows whose event is missing (BR-044, R-11). */
export type EventGap = { eventType: PilotEventType; rowsWithoutEvent: number };

export type PilotRecordProblem =
  | { kind: 'invalid'; field: string; code: 'missing' | 'not_an_object' | 'unknown_type' | 'not_a_uuid' | 'not_a_time' }
  | { kind: 'invalid'; field: 'attrs'; code: 'content_key' | 'bad_value'; key: string }
  | { kind: 'invalid'; field: 'id' | 'rowsWithoutEvent'; code: 'not_a_count' };

/** Why an operator read gave no values. `denied` carries no content (AC 2). */
export type MeasurementReadError =
  Denied | Unauthenticated | Transport | { kind: 'malformed'; row: number; problem: PilotRecordProblem };

export type EventRange = { from: Instant | null; until: Instant | null };
