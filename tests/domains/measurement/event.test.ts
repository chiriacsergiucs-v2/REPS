// Task 115 (T-039, T-174, T-175, T-176): parsePilotEvent, parseEventGap and createMeasurementReads. A valid row gives a
// typed value; a content key, a nested value, an unknown type, a bad uuid or time and a negative count are each a typed
// problem; extra columns never reach the value; a denied read returns no rows and no text.
import { describe, expect, test } from 'vitest';
import {
  PILOT_ATTR_KEYS,
  PILOT_EVENT_TYPES,
  PILOT_ID_FIELDS,
  createMeasurementReads,
  parseEventGap,
  parsePilotEvent,
  type MeasurementDoor,
  type DoorAnswer,
} from '@reps/domain-measurement';

const UUID = 'b0000000-0000-4000-8000-000000000001';
const row = (over: Record<string, unknown> = {}) => ({
  id: 7,
  event_type: 'food_entry_created',
  occurred_at: '2026-12-15T10:00:00.000Z',
  actor_id: UUID,
  attrs: { route: 'label', elapsed_ms: 12, state: true },
  ...over,
});

describe('T-039 parsePilotEvent', () => {
  test('a valid row gives a typed value with null for every absent id', () => {
    const parsed = parsePilotEvent(row());
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.value).toMatchObject({
      id: 7,
      eventType: 'food_entry_created',
      occurredAt: '2026-12-15T10:00:00.000Z',
      actorId: UUID,
      attrs: { route: 'label', elapsed_ms: 12, state: true },
    });
    for (const field of PILOT_ID_FIELDS.filter((f) => f !== 'actorId')) expect(parsed.value[field]).toBeNull();
  });

  test('a bigint id as digit text is a count; a missing attrs column is an empty object', () => {
    const parsed = parsePilotEvent({ ...row({ id: '12' }), attrs: undefined });
    expect(parsed.ok && parsed.value.id).toBe(12);
    expect(parsed.ok && parsed.value.attrs).toEqual({});
  });

  test('every known event type and attribute key is accepted', () => {
    for (const type of PILOT_EVENT_TYPES) expect(parsePilotEvent(row({ event_type: type })).ok).toBe(true);
    const attrs = Object.fromEntries(PILOT_ATTR_KEYS.map((k) => [k, 1]));
    expect(parsePilotEvent(row({ attrs })).ok).toBe(true);
  });

  test('T-039 an attribute key outside the whitelist is refused as content_key, never dropped', () => {
    expect(parsePilotEvent(row({ attrs: { route: 'x', note_text: 'ceva' } }))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'attrs', code: 'content_key', key: 'note_text' },
    });
  });

  test('a nested attribute value is refused as bad_value', () => {
    expect(parsePilotEvent(row({ attrs: { route: { a: 1 } } }))).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'attrs', code: 'bad_value', key: 'route' },
    });
    expect(parsePilotEvent(row({ attrs: { route: null } })).ok).toBe(false);
  });

  test.each([
    ['attrs not an object', { attrs: [1] }, { field: 'attrs', code: 'not_an_object' }],
    ['an unknown type', { event_type: 'note_text_read' }, { field: 'eventType', code: 'unknown_type' }],
    ['a bad time', { occurred_at: 'ieri' }, { field: 'occurredAt', code: 'not_a_time' }],
    ['a missing time', { occurred_at: undefined }, { field: 'occurredAt', code: 'not_a_time' }],
    ['a bad uuid', { actor_id: 'nu-este-uuid' }, { field: 'actorId', code: 'not_a_uuid' }],
    ['a non-string uuid', { client_id: 5 }, { field: 'clientId', code: 'not_a_uuid' }],
    ['a negative id', { id: -1 }, { field: 'id', code: 'not_a_count' }],
    ['a fractional id', { id: 1.5 }, { field: 'id', code: 'not_a_count' }],
    ['a signed digit text id', { id: '-3' }, { field: 'id', code: 'not_a_count' }],
  ])('%s is a typed problem', (_name, over, expected) => {
    expect(parsePilotEvent(row(over))).toEqual({
      ok: false,
      error: expect.objectContaining({ kind: 'invalid', ...expected }),
    });
  });

  test.each([null, undefined, 'x', 3, [row()]])('a non-object row (%j) is a typed problem', (raw) => {
    expect(parsePilotEvent(raw)).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'row', code: 'not_an_object' },
    });
  });

  test('T-174 extra columns never reach the value', () => {
    const parsed = parsePilotEvent(row({ note_text: 'ceva', email: 'x@example.test', payload: { a: 1 } }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(Object.keys(parsed.value).sort()).toEqual(
      ['attrs', 'eventType', 'id', 'occurredAt', ...PILOT_ID_FIELDS].sort(),
    );
    expect(JSON.stringify(parsed.value)).not.toContain('ceva');
  });
});

describe('T-175 parseEventGap', () => {
  test('a valid row gives a typed value and extra columns are ignored', () => {
    expect(parseEventGap({ event_type: 'note_published', rows_without_event: '4', other: 1 })).toEqual({
      ok: true,
      value: { eventType: 'note_published', rowsWithoutEvent: 4 },
    });
    expect(parseEventGap({ event_type: 'note_published', rows_without_event: 0 }).ok).toBe(true);
  });

  test.each([
    ['an unknown type', { event_type: 'x', rows_without_event: 1 }, { field: 'eventType', code: 'unknown_type' }],
    [
      'a negative count',
      { event_type: 'note_published', rows_without_event: -1 },
      { field: 'rowsWithoutEvent', code: 'not_a_count' },
    ],
    ['a missing count', { event_type: 'note_published' }, { field: 'rowsWithoutEvent', code: 'not_a_count' }],
    [
      'a nested count',
      { event_type: 'note_published', rows_without_event: [1] },
      { field: 'rowsWithoutEvent', code: 'not_a_count' },
    ],
  ])('%s is a typed problem', (_name, raw, expected) => {
    expect(parseEventGap(raw)).toEqual({ ok: false, error: { kind: 'invalid', ...expected } });
  });

  test('a non-object row is a typed problem', () => {
    expect(parseEventGap(null)).toEqual({ ok: false, error: { kind: 'invalid', field: 'row', code: 'not_an_object' } });
  });
});

const doorOf = (events: DoorAnswer, gaps: DoorAnswer = events): MeasurementDoor & { ranges: unknown[] } => {
  const ranges: unknown[] = [];
  return {
    ranges,
    readEvents: async (range) => (ranges.push(range), events),
    readGaps: async () => gaps,
  };
};

describe('T-176 createMeasurementReads', () => {
  test('rows become typed events and gap rows; the default range is open at both ends', async () => {
    const door = doorOf(
      { kind: 'answer', body: [row(), row({ id: 8 })] },
      { kind: 'answer', body: [{ event_type: 'note_published', rows_without_event: 2 }] },
    );
    const reads = createMeasurementReads(door);
    const events = await reads.readEvents();
    expect(events.ok && events.value.map((e) => e.id)).toEqual([7, 8]);
    expect(door.ranges).toEqual([{ from: null, until: null }]);
    expect(await reads.readGaps()).toEqual({
      ok: true,
      value: [{ eventType: 'note_published', rowsWithoutEvent: 2 }],
    });
  });

  test('a given range is passed to the door unchanged', async () => {
    const door = doorOf({ kind: 'answer', body: [] });
    const range = { from: '2026-12-01T00:00:00.000Z', until: null } as never;
    expect(await createMeasurementReads(door).readEvents(range)).toEqual({ ok: true, value: [] });
    expect(door.ranges).toEqual([range]);
  });

  test('a denied answer returns { kind: "denied" } with no rows and no text', async () => {
    const reads = createMeasurementReads(doorOf({ kind: 'denied', reason: 'texte' } as never));
    const events = await reads.readEvents();
    const gaps = await reads.readGaps();
    expect(events).toEqual({ ok: false, error: { kind: 'denied' } });
    expect(gaps).toEqual({ ok: false, error: { kind: 'denied' } });
    expect(JSON.stringify(events)).not.toContain('texte');
  });

  test.each(['unauthenticated', 'offline', 'unconfirmed'] as const)('%s passes through', async (kind) => {
    const reads = createMeasurementReads(doorOf({ kind } as DoorAnswer));
    expect(await reads.readEvents()).toEqual({ ok: false, error: { kind } });
    expect(await reads.readGaps()).toEqual({ ok: false, error: { kind } });
  });

  test('a malformed row names its index and problem', async () => {
    const reads = createMeasurementReads(doorOf({ kind: 'answer', body: [row(), row({ event_type: 'x' }), row()] }));
    expect(await reads.readEvents()).toEqual({
      ok: false,
      error: { kind: 'malformed', row: 1, problem: { kind: 'invalid', field: 'eventType', code: 'unknown_type' } },
    });
  });

  test('a body that is not a list is malformed at row -1', async () => {
    const reads = createMeasurementReads(doorOf({ kind: 'answer', body: { rows: [] } }));
    expect(await reads.readGaps()).toEqual({
      ok: false,
      error: { kind: 'malformed', row: -1, problem: { kind: 'invalid', field: 'rows', code: 'not_an_object' } },
    });
  });
});
