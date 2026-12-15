// WS-24 workspace-approve function (WS-T-OPS-02, WS-T-OPS-03, WS-T-02-01..02, WS-T-24-05): origin and method guard, request shape, the database owner guard
// as the only authorization, one dispatch per live request, and each GitHub answer recorded as its outcome. The
// database and GitHub are fakes here; the SQL side is supabase/tests/workspace_wp_request.sql.
import { describe, expect, test, vi } from 'vitest';
import {
  dispatchOutcome,
  handle,
  parseRequest,
  type Deps,
  type DispatchOutcome,
  type Rpc,
} from '../../supabase/functions/workspace-approve/handler.ts';

const ORIGIN = 'https://owner.example.test';
const body = {
  operationId: '00000000-0000-4000-8000-0000000000c1',
  taskKey: 'PT-046',
  approvalText: 'Aprob PT-046 ca pachet de lucru.',
  sourceSha: 'a'.repeat(40),
};
const row = (status: string) => ({ operationId: body.operationId, taskKey: body.taskKey, status });

function deps(over: Partial<Deps> & { rows?: Record<string, unknown> } = {}) {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const rpc: Rpc = vi.fn(async (name, args) => {
    calls.push({ name, args });
    if (name === 'workspace_request_wp') return { data: over.rows?.request ?? row('requested'), error: null };
    return { data: row(String(args.p_outcome)), error: null };
  });
  const dispatch = vi.fn(async (): Promise<DispatchOutcome> => 'dispatched');
  const d: Deps = { rpc, dispatch, allowedOrigin: ORIGIN, today: () => '2026-12-15', ...over };
  return { d, calls, dispatch: d.dispatch as typeof dispatch };
}
const post = (b: unknown = body, origin: string | null = ORIGIN) => ({ method: 'POST', origin, body: b });

describe('WS-T-OPS-02 only the dashboard origin and POST reach the handler', () => {
  test('another origin gets no CORS grant and nothing is recorded', async () => {
    const { d, calls } = deps();
    const answer = await handle(post(body, 'https://evil.example.test'), d);
    expect([answer.status, answer.headers['Access-Control-Allow-Origin']]).toEqual([403, undefined]);
    expect(calls).toEqual([]);
  });
  test('an unconfigured origin refuses every call', async () => {
    const { d } = deps({ allowedOrigin: '' });
    expect((await handle(post(body, ''), d)).status).toBe(403);
  });
  test('the preflight answers with the one allowed origin', async () => {
    const { d } = deps();
    const answer = await handle({ method: 'OPTIONS', origin: ORIGIN, body: null }, d);
    expect([answer.status, answer.headers['Access-Control-Allow-Origin']]).toEqual([204, ORIGIN]);
  });
  test('GET is refused', async () => {
    const { d } = deps();
    expect((await handle({ method: 'GET', origin: ORIGIN, body: null }, d)).status).toBe(405);
  });
});

describe('WS-T-OPS-02 the request shape', () => {
  test.each([
    ['a work package id', { ...body, taskKey: 'WP-046' }],
    ['a line break in the approval', { ...body, approvalText: 'Aprob\nrm -rf /' }],
    ['an empty approval', { ...body, approvalText: '' }],
    ['a padded approval', { ...body, approvalText: ' Aprob ' }],
    ['a short sha', { ...body, sourceSha: 'abc1234' }],
    ['an extra field', { ...body, ref: 'feature' }],
    ['a non-uuid operation id', { ...body, operationId: 'op-1' }],
    ['an array', [body]],
  ])('%s is rejected before the database is called', async (_label, b) => {
    expect(parseRequest(b)).toBeNull();
    const { d, calls } = deps();
    expect((await handle(post(b), d)).body).toEqual({ error: 'invalid_wp_request' });
    expect(calls).toEqual([]);
  });
  test('a call without a bearer token is 401', async () => {
    const { d } = deps({ rpc: null });
    expect((await handle(post(), d)).status).toBe(401);
  });
});

describe('WS-T-02-01 WS-T-02-02 authorization is the database owner guard', () => {
  test('a refusal by require_owner is 403 and nothing is dispatched', async () => {
    const { d, dispatch } = deps({
      rpc: async () => ({ data: null, error: { code: '42501', message: 'Workspace access denied' } }),
    });
    const answer = await handle(post(), d);
    expect([answer.status, answer.body]).toEqual([403, { error: 'denied' }]);
    expect(dispatch).not.toHaveBeenCalled();
  });
  test.each([
    ['already_requested', 409],
    ['operation_conflict', 409],
    ['invalid_wp_request', 400],
  ])('the typed refusal %s is %i', async (message, status) => {
    const { d, dispatch } = deps({ rpc: async () => ({ data: null, error: { code: '22023', message } }) });
    expect(await handle(post(), d)).toMatchObject({ status, body: { error: message } });
    expect(dispatch).not.toHaveBeenCalled();
  });
  test('an untyped database error is 502 without its text', async () => {
    const { d } = deps({ rpc: async () => ({ data: null, error: { code: 'XX000', message: 'secret detail' } }) });
    expect(await handle(post(), d)).toMatchObject({ status: 502, body: { error: 'backend_unavailable' } });
  });
});

describe('WS-T-OPS-03 one dispatch per live request', () => {
  test('a new request starts the workflow with the owner text, today and the pinned source', async () => {
    const { d, calls, dispatch } = deps();
    const answer = await handle(post(), d);
    expect(answer.status).toBe(202);
    expect(dispatch).toHaveBeenCalledWith({
      task_key: 'PT-046',
      operation_id: body.operationId,
      approval_text: 'Aprob PT-046 ca pachet de lucru.',
      approved_on: '2026-12-15',
      source_sha: 'a'.repeat(40),
    });
    expect(calls.map((c) => [c.name, c.args.p_outcome ?? null])).toEqual([
      ['workspace_request_wp', null],
      ['workspace_settle_wp_request', 'dispatched'],
    ]);
  });
  test('a replay of a dispatched request answers from the record and dispatches nothing', async () => {
    const { d, calls, dispatch } = deps({ rows: { request: row('dispatched') } });
    expect(await handle(post(), d)).toMatchObject({ status: 200, body: { status: 'dispatched' } });
    expect(dispatch).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });
});

describe('WS-T-24-05 every GitHub answer is recorded as its outcome', () => {
  test.each([
    ['refused', 'dispatch_failed', 'github_refused', 502],
    ['unknown', 'ambiguous', 'no_answer', 504],
  ] as const)('%s is recorded as %s', async (outcome, status, detail, http) => {
    const { d, calls } = deps({ dispatch: async () => outcome });
    expect((await handle(post(), d)).status).toBe(http);
    expect(calls[1]?.args).toMatchObject({ p_outcome: status, p_detail: detail });
  });
  test('the HTTP status of the dispatch call maps to the outcome', () => {
    expect([204, 404, 422, 500, null].map(dispatchOutcome)).toEqual([
      'dispatched',
      'refused',
      'refused',
      'unknown',
      'unknown',
    ]);
  });
});
