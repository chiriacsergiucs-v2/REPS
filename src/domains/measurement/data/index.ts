// measurement data adapter (Task 115, was PT-040; PF-099, F-013; ADR-016, C-ME-02 and the view
// `measurement_event_gaps`). A read-only port: it turns what the operator read returns into typed values and every
// refusal into a typed error. A denied read returns `{ kind: 'denied' }` and nothing else, no rows and no text (AC 2).
// It writes nothing: events are written by the commands in their own transaction (C-ME-01, not callable by clients).
//
// OPEN (owner question on Task 115): the repository gives the adapter no door to call. `private.measurement_read_pilot_events`
// is in the private schema and granted to the service role only (migration 20261209000300), and the view has no grant to
// an API role (20261212000200); owner decision 2026-12-15 (PA-010, PA-020 option b) keeps the operator outside the app.
// So no backend binding is made here and nothing in `src/app` uses this port. A binding needs an operator-checked public
// function, which is an authorization change (operating model §7.2 item 1) and an owner decision.
import type { Denied, Transport, Unauthenticated } from '../../../shared/errors.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import { parseEventGap, parsePilotEvent } from '../model/index.ts';
import type { EventGap, EventRange, MeasurementReadError, PilotEvent, PilotRecordProblem } from '../model/types.ts';

/** What one read of the operator's door answers: the rows as the database returned them, or a refusal. */
export type DoorAnswer = { kind: 'answer'; body: unknown } | Denied | Unauthenticated | Transport;

/** The operator's read door; supplied by the caller once the owner decides how the operator reaches it. */
export interface MeasurementDoor {
  readEvents(range: EventRange): Promise<DoorAnswer>;
  readGaps(): Promise<DoorAnswer>;
}

export interface MeasurementReads {
  /** C-ME-02: events in insertion order, optionally between two instants (from inclusive, until exclusive). */
  readEvents(range?: EventRange): Promise<Result<PilotEvent[], MeasurementReadError>>;
  /** The view `measurement_event_gaps`: how many rows have no event, by type (a gap is never "inactive", BR-044). */
  readGaps(): Promise<Result<EventGap[], MeasurementReadError>>;
}

function parseRows<T>(
  body: unknown,
  parse: (row: unknown) => Result<T, PilotRecordProblem>,
): Result<T[], MeasurementReadError> {
  if (!Array.isArray(body)) {
    return err({ kind: 'malformed', row: -1, problem: { kind: 'invalid', field: 'rows', code: 'not_an_object' } });
  }
  const rows: T[] = [];
  for (const [row, raw] of body.entries()) {
    const parsed = parse(raw);
    if (!parsed.ok) return err({ kind: 'malformed', row, problem: parsed.error });
    rows.push(parsed.value);
  }
  return ok(rows);
}

/** A refusal carries its kind only: a denied read never passes on a body (AC 2). */
function refusal(answer: Exclude<DoorAnswer, { kind: 'answer' }>): MeasurementReadError {
  return { kind: answer.kind };
}

export function createMeasurementReads(door: MeasurementDoor): MeasurementReads {
  return {
    async readEvents(range = { from: null, until: null }) {
      const answer = await door.readEvents(range);
      return answer.kind === 'answer' ? parseRows(answer.body, parsePilotEvent) : err(refusal(answer));
    },
    async readGaps() {
      const answer = await door.readGaps();
      return answer.kind === 'answer' ? parseRows(answer.body, parseEventGap) : err(refusal(answer));
    },
  };
}
