// WS-24 (ADR-023, accepted by the owner 2026-12-15): the trusted dispatcher behind the dashboard's "Aprobă și creează
// WP" button. Pure: the Deno entry (index.ts) injects the caller-scoped database client and the GitHub dispatch, so the
// whole decision is unit-tested (tests/research/workspace-approve-handler.test.ts).
//
// Authorization is decided in the database: every call runs as the caller (their token), and the RPC's owner guard
// (workspace_private.require_owner) refuses anyone but the bound owner. This file only shapes the request, starts the
// workflow once per live request and records the outcome. It never logs the approval text, a token or a header.

export type RpcError = { code?: string; message?: string } | null;
export type Rpc = (name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: RpcError }>;
export type DispatchOutcome = 'dispatched' | 'refused' | 'unknown';
export type WorkflowInputs = {
  task_key: string;
  operation_id: string;
  approval_text: string;
  approved_on: string;
  source_sha: string;
};
export type Deps = {
  /** The database client acting as the caller; null when the request carries no bearer token. */
  rpc: Rpc | null;
  dispatch: (inputs: WorkflowInputs) => Promise<DispatchOutcome>;
  allowedOrigin: string;
  today: () => string;
};
export type Incoming = { method: string; origin: string | null; body: unknown };
export type Outgoing = { status: number; headers: Record<string, string>; body: unknown };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TASK = /^PT-\d{3}$/;
const SHA = /^[0-9a-f]{40}$/;
// eslint-disable-next-line no-control-regex -- the rule itself: no control character in the approval text
const CONTROL = /[\u0000-\u001f\u007f]/;

export type Request = { operationId: string; taskKey: string; approvalText: string; sourceSha: string };

/** The request body, or null when it is not exactly the four expected strings in their formats. */
export function parseRequest(body: unknown): Request | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b).sort().join(',');
  if (keys !== 'approvalText,operationId,sourceSha,taskKey') return null;
  const { operationId, taskKey, approvalText, sourceSha } = b;
  if (typeof operationId !== 'string' || !UUID.test(operationId)) return null;
  if (typeof taskKey !== 'string' || !TASK.test(taskKey)) return null;
  if (typeof sourceSha !== 'string' || !SHA.test(sourceSha)) return null;
  if (typeof approvalText !== 'string' || approvalText !== approvalText.trim()) return null;
  if (approvalText.length < 1 || approvalText.length > 500 || CONTROL.test(approvalText)) return null;
  return { operationId, taskKey, approvalText, sourceSha };
}

type Row = { operationId: string; taskKey: string; status: string };
function isRow(value: unknown): value is Row {
  if (!value || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return typeof v.operationId === 'string' && typeof v.taskKey === 'string' && typeof v.status === 'string';
}

const TYPED = new Set([
  'invalid_request',
  'invalid_wp_request',
  'operation_conflict',
  'already_requested',
  'request_missing',
  'invalid_transition',
]);

/** A database refusal as an HTTP answer: the owner guard is 403, a typed refusal is 409 or 400, the rest 502. */
function refusal(error: NonNullable<RpcError>, headers: Record<string, string>): Outgoing {
  if (error.code === '42501') return { status: 403, headers, body: { error: 'denied' } };
  if (error.code === '22023' && error.message && TYPED.has(error.message)) {
    const conflict = ['operation_conflict', 'already_requested', 'invalid_transition'].includes(error.message);
    return { status: conflict ? 409 : 400, headers, body: { error: error.message } };
  }
  return { status: 502, headers, body: { error: 'backend_unavailable' } };
}

function cors(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey, x-client-info',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
}

export async function handle(req: Incoming, deps: Deps): Promise<Outgoing> {
  // Only the published dashboard may call: a browser on another origin gets no CORS grant.
  if (!deps.allowedOrigin || req.origin !== deps.allowedOrigin) {
    return { status: 403, headers: { 'Cache-Control': 'no-store' }, body: { error: 'origin_not_allowed' } };
  }
  const headers = cors(deps.allowedOrigin);
  if (req.method === 'OPTIONS') return { status: 204, headers, body: null };
  if (req.method !== 'POST') return { status: 405, headers, body: { error: 'method_not_allowed' } };
  if (!deps.rpc) return { status: 401, headers, body: { error: 'unauthenticated' } };
  const request = parseRequest(req.body);
  if (!request) return { status: 400, headers, body: { error: 'invalid_wp_request' } };

  const recorded = await deps.rpc('workspace_request_wp', {
    p_version: 1,
    p_operation_id: request.operationId,
    p_request: { taskKey: request.taskKey, approvalText: request.approvalText, sourceSha: request.sourceSha },
  });
  if (recorded.error) return refusal(recorded.error, headers);
  if (!isRow(recorded.data)) return { status: 502, headers, body: { error: 'backend_unavailable' } };
  // A request already dispatched is answered from the record: a second click never starts a second run.
  if (recorded.data.status === 'dispatched') return { status: 200, headers, body: recorded.data };

  const outcome = await deps.dispatch({
    task_key: request.taskKey,
    operation_id: request.operationId,
    approval_text: request.approvalText,
    approved_on: deps.today(),
    source_sha: request.sourceSha,
  });
  const [status, detail] =
    outcome === 'dispatched'
      ? (['dispatched', null] as const)
      : outcome === 'refused'
        ? (['dispatch_failed', 'github_refused'] as const)
        : (['ambiguous', 'no_answer'] as const);
  const settled = await deps.rpc('workspace_settle_wp_request', {
    p_version: 1,
    p_operation_id: request.operationId,
    p_outcome: status,
    p_detail: detail,
  });
  if (settled.error) return refusal(settled.error, headers);
  if (!isRow(settled.data)) return { status: 502, headers, body: { error: 'backend_unavailable' } };
  return { status: outcome === 'dispatched' ? 202 : outcome === 'refused' ? 502 : 504, headers, body: settled.data };
}

/** GitHub's answer to a workflow dispatch: 204 started it, another 4xx refused it, anything else is unknown. */
export function dispatchOutcome(status: number | null): DispatchOutcome {
  if (status === 204) return 'dispatched';
  if (status !== null && status >= 400 && status < 500) return 'refused';
  return 'unknown';
}
