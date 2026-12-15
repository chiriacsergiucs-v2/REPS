// Concurrent finishes of one workout on the local stack (WP-041; test-matrix.md S3; G-034). pgTAP runs on one
// connection, so strength_finish.sql proves the sequential retry and `already_confirmed` only; here the calls are sent
// at the same time as separate HTTP requests, which the REST server runs on separate database connections.
// T-023 (AC-F004-02, BR-019, TH-013): overlapping calls with the same operation id create one session.
// D-426: overlapping calls with two operation ids for one session id still create one session; the losing operation
// answers `already_confirmed` and a retry of it answers the same, so the device can clear its draft. Before G-114 the
// loser could answer `operation_conflict` (stored in its receipt) or raise 23505 (CI run 48668091903); the finish now
// serializes per session id with an advisory lock (migration 20261212000300).
// Runs only with `pnpm test:integration` after `supabase start` (CI S3). Synthetic accounts only (FX-01, FX-04).
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, test } from 'vitest';
import {
  call,
  exercise,
  giveConsent,
  newAccount,
  rows,
  sessionPayload,
  stackConfigured,
  type Account,
} from './stack.ts';

const PARALLEL = 4;
let client: Account;
let exerciseId = '';

beforeAll(async () => {
  expect(stackConfigured(), 'VITE_BACKEND_URL and VITE_BACKEND_PUBLISHABLE_KEY from supabase status').toBe(true);
  client = await newAccount('t023');
  await giveConsent(client);
  exerciseId = await exercise(client, 'Ramat cu haltera');
});

describe('two connections finish one workout at the same time', () => {
  test('T-023 overlapping finishes with the same operation id create one session and answer alike', async () => {
    const operationId = randomUUID();
    const session = sessionPayload(exerciseId, '2026-12-08', 3);
    const answers = await Promise.all(
      Array.from({ length: PARALLEL }, () =>
        call(client, 'strength_finish_session', { p_operation_id: operationId, p_session: session }),
      ),
    );
    const first = answers[0];
    expect(first).toMatchObject({ ok: true, value: { sessionId: session.id, revision: 1, setCount: 3 } });
    for (const answer of answers) expect(answer).toEqual(first);

    expect(await rows(client, 'strength_sessions', 'id', { id: session.id })).toHaveLength(1);
    expect(await rows(client, 'strength_sets', 'id', { session_id: session.id })).toHaveLength(3);
    expect(await rows(client, 'strength_sessions', 'id', { session_date: '2026-12-08' })).toHaveLength(1);
  });

  test('D-426 overlapping finishes of one session under two operation ids create one session', async () => {
    const session = sessionPayload(exerciseId, '2026-12-09', 2);
    const operations = [randomUUID(), randomUUID()];
    const settled = await Promise.all(
      operations.map((operationId) =>
        call(client, 'strength_finish_session', { p_operation_id: operationId, p_session: session }),
      ),
    );
    // Exactly one operation creates the session; the other waits for it and answers `already_confirmed` (SM-3 row 11),
    // never `operation_conflict` and never a raised 23505 (G-114).
    expect(settled.filter((a) => a.ok)).toHaveLength(1);
    const loserIndex = settled.findIndex((a) => !a.ok);
    expect(settled[loserIndex], 'the losing answer').toEqual({
      ok: false,
      error: { kind: 'already_confirmed', sessionId: session.id, revision: 1 },
    });
    expect(await rows(client, 'strength_sessions', 'id', { id: session.id })).toHaveLength(1);
    expect(await rows(client, 'strength_sets', 'id', { session_id: session.id })).toHaveLength(2);

    // The device retries the losing operation with its stored id (BR-019): the answer is `already_confirmed` with
    // the session id, and still no second session exists.
    const loser = operations[loserIndex];
    const retry = await call(client, 'strength_finish_session', { p_operation_id: loser, p_session: session });
    expect(retry).toEqual({ ok: false, error: { kind: 'already_confirmed', sessionId: session.id, revision: 1 } });
    expect(await rows(client, 'strength_sessions', 'id', { session_date: '2026-12-09' })).toHaveLength(1);
  });
});
