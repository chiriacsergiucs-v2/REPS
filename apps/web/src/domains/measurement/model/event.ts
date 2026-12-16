// Reading one operator row into a typed value (Task 115, AC 1 and 3). Rows come from `measurement_events` and the view
// `measurement_event_gaps` (snake_case columns). Every problem is a typed value with its field; nothing is dropped or
// repaired (ADR-012). Only the known columns are read, so no other column can become part of an event, and an attribute
// key outside the whitelist is refused, not ignored: an event never holds note text, load, reps or energy values
// (BR-044). Pure: imports only the shared kernel (EN-4).
import { err, ok, type Result } from '../../../shared/result.ts';
import { parseUuid, type Uuid } from '../../../shared/ids.ts';
import type { Instant } from '../../../shared/time.ts';
import {
  PILOT_ATTR_KEYS,
  PILOT_EVENT_TYPES,
  type EventGap,
  type PilotAttrs,
  type PilotAttrValue,
  type PilotEvent,
  type PilotEventType,
  type PilotIdField,
  type PilotRecordProblem,
} from './types.ts';

const COLUMN: Record<PilotIdField, string> = {
  actorId: 'actor_id',
  clientId: 'client_id',
  trainerId: 'trainer_id',
  relationshipId: 'relationship_id',
  invitationId: 'invitation_id',
  sessionId: 'session_id',
  noteId: 'note_id',
  commentId: 'comment_id',
  entryId: 'entry_id',
  batchId: 'batch_id',
  grantVersionId: 'grant_version_id',
};

const isRecord = (raw: unknown): raw is Record<string, unknown> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw);

const isType = (raw: unknown): raw is PilotEventType => (PILOT_EVENT_TYPES as readonly unknown[]).includes(raw);

/** A bigint column arrives as a number or as digit text; anything else is not a count. */
function readCount(raw: unknown): number | null {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function readAttrs(raw: unknown): Result<PilotAttrs, PilotRecordProblem> {
  if (!isRecord(raw)) return err({ kind: 'invalid', field: 'attrs', code: 'not_an_object' });
  const attrs: PilotAttrs = {};
  for (const [key, value] of Object.entries(raw)) {
    if (!(PILOT_ATTR_KEYS as readonly string[]).includes(key)) {
      return err({ kind: 'invalid', field: 'attrs', code: 'content_key', key });
    }
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      return err({ kind: 'invalid', field: 'attrs', code: 'bad_value', key });
    }
    attrs[key as keyof PilotAttrs] = value as PilotAttrValue;
  }
  return ok(attrs);
}

/** One `measurement_events` row as a `PilotEvent`, or the first problem found. */
export function parsePilotEvent(raw: unknown): Result<PilotEvent, PilotRecordProblem> {
  if (!isRecord(raw)) return err({ kind: 'invalid', field: 'row', code: 'not_an_object' });
  const id = readCount(raw.id);
  if (id === null) return err({ kind: 'invalid', field: 'id', code: 'not_a_count' });
  if (!isType(raw.event_type)) return err({ kind: 'invalid', field: 'eventType', code: 'unknown_type' });
  const at = raw.occurred_at;
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) {
    return err({ kind: 'invalid', field: 'occurredAt', code: 'not_a_time' });
  }
  const ids = {} as Record<PilotIdField, Uuid | null>;
  for (const [field, column] of Object.entries(COLUMN) as [PilotIdField, string][]) {
    const value = raw[column];
    if (value === null || value === undefined) {
      ids[field] = null;
      continue;
    }
    const parsed = typeof value === 'string' ? parseUuid(value) : null;
    if (!parsed?.ok) return err({ kind: 'invalid', field, code: 'not_a_uuid' });
    ids[field] = parsed.value;
  }
  const attrs = readAttrs(raw.attrs ?? {});
  if (!attrs.ok) return attrs;
  return ok({ id, eventType: raw.event_type, occurredAt: at as Instant, attrs: attrs.value, ...ids });
}

/** One row of `measurement_event_gaps` as an `EventGap`, or the first problem found. */
export function parseEventGap(raw: unknown): Result<EventGap, PilotRecordProblem> {
  if (!isRecord(raw)) return err({ kind: 'invalid', field: 'row', code: 'not_an_object' });
  if (!isType(raw.event_type)) return err({ kind: 'invalid', field: 'eventType', code: 'unknown_type' });
  const rows = readCount(raw.rows_without_event);
  if (rows === null) return err({ kind: 'invalid', field: 'rowsWithoutEvent', code: 'not_a_count' });
  return ok({ eventType: raw.event_type, rowsWithoutEvent: rows });
}
