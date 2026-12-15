// WS-23 (DP-06): the execution orchestrator, queue and locking. Pure logic over a state value it is given and returns:
// it reads no file, calls no provider, opens no network connection, holds no secret, takes no clock or random id (the
// caller injects `now` and run ids) and starts nothing. Owner decisions 2026-12-14 (`goals/workspace-next5.md` › Owner
// answers): built as pure logic like WS-21 and WS-22, with an additive owner-only database migration for the durable
// receipts, lock and fence (migration `20261214140000_workspace_execution_control`); NO dispatch, workflow
// trigger, provider call, secret or scheduled start. ADR-023 and the security review (G-116) still gate any real
// dispatch. A "start" here is a state transition on a value: a run record moves to `starting`; nothing is launched.
//
// Every function returns a typed result and never throws: malformed input and any exception are typed denials (QG-15).
// Unknown denies. Eligibility is not re-implemented: `startRun` and `retryRun` run the WS-21 engine on the evidence they
// are given, with the owner intents and the global lock taken from the orchestrator state (never from the caller), and
// need an allow. Erasable TypeScript only, so Node can load it without a build step.

import {
  evaluateDispatch,
  type DispatchEvidence,
  type DispatchRequest,
  type OwnerIntent,
  type Reason,
} from './dispatch-eligibility.ts';

export const RUN_STATUSES = [
  'starting',
  'ambiguous',
  'running',
  'cancel_pending',
  'succeeded',
  'failed',
  'cancelled',
] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];
/** Statuses that hold the single global active-run lock; cancel_pending and ambiguous hold it until resolved. */
export const ACTIVE_STATUSES: readonly RunStatus[] = ['starting', 'ambiguous', 'running', 'cancel_pending'];

/** Events a run takes; there is no event for a sync or a snapshot: neither can move a run (WS-AC-23-06). */
export const EVENTS = [
  'acknowledged',
  'ambiguous',
  'reconciled_running',
  'reconciled_not_started',
  'succeeded',
  'failed',
  'cancel_requested',
  'cancel_confirmed',
] as const;
export type RunEvent = (typeof EVENTS)[number];

/** The only trigger that may start a run: the owner's explicit start command (WS-C-07). Anything else is refused. */
export const OWNER_START = 'owner_start';

/** `from status → event → to status`; any pair not listed is refused. */
const TRANSITIONS: Readonly<Record<RunStatus, Readonly<Partial<Record<RunEvent, RunStatus>>>>> = {
  starting: { acknowledged: 'running', ambiguous: 'ambiguous', failed: 'failed', cancel_requested: 'cancel_pending' },
  ambiguous: { reconciled_running: 'running', reconciled_not_started: 'failed', cancel_requested: 'cancel_pending' },
  running: { succeeded: 'succeeded', failed: 'failed', cancel_requested: 'cancel_pending' },
  // A run may end on its own while a cancel is pending; only `cancel_confirmed` ever yields `cancelled`.
  cancel_pending: { cancel_confirmed: 'cancelled', succeeded: 'succeeded', failed: 'failed' },
  succeeded: {},
  failed: {},
  cancelled: {},
};

/** Typed error codes (QG-15). */
export type ErrorCode =
  | 'orchestrator_failed'
  | 'invalid_input'
  | 'invalid_state'
  | 'automatic_launch_denied'
  | 'invalid_intent'
  | 'intent_unbound'
  | 'intent_expired'
  | 'operation_conflict'
  | 'run_id_in_use'
  | 'locked'
  | 'limits_missing'
  | 'limits_invalid'
  | 'limits_unapproved'
  | 'not_eligible'
  | 'run_not_found'
  | 'run_closed'
  | 'invalid_event'
  | 'invalid_fence'
  | 'stale_fence'
  | 'lease_held'
  | 'lease_expired'
  | 'invalid_transition'
  | 'reconcile_required'
  | 'not_retriable'
  | 'retries_exhausted';

export type OrchestratorError = {
  readonly code: ErrorCode;
  /** The run, operation or package the error is about (for `locked`, the package holding the lock). */
  readonly id?: string;
  /** For `not_eligible`: every reason the WS-21 engine gave, in its order. */
  readonly reasons?: readonly Reason[];
};
export type Failure = { readonly ok: false; readonly errors: readonly OrchestratorError[] };

/**
 * Owner-approved limits (WS-AC-OPS-06). The orchestrator holds no value of its own: the caller passes the approved
 * numbers, and nothing starts, leases or retries without them. The values are an owner decision, open (G-142).
 */
export type ApprovedLimits = {
  readonly approved: boolean;
  /** Attempts per operation, the first start included. */
  readonly maxAttempts: number;
  /** Seconds a lease lasts. */
  readonly leaseSeconds: number;
};

/** One run: the single global active-run lock, lease and fence in one record (mirrors the SQL `execution_run`). */
export type RunRecord = {
  readonly runId: string;
  readonly operationId: string;
  readonly packageKey: string;
  readonly provider: string;
  readonly baseSha: string;
  readonly previewDigest: string;
  readonly budgetPolicyId: string;
  readonly planReference: string;
  readonly status: RunStatus;
  /** Monotonically increasing: a new lease or a retry takes a higher one; a callback must carry the current one. */
  readonly fence: number;
  readonly attempts: number;
  readonly leaseExpiresAtMs: number;
};
/** Receipts are `OwnerIntent` records with `consumed` always stated; the state, not the caller, says if one is used. */
export type OrchestratorState = {
  readonly receipts: readonly (OwnerIntent & { readonly consumed: boolean })[];
  readonly runs: readonly RunRecord[];
};

export type RecordResult =
  { readonly ok: true; readonly state: OrchestratorState; readonly replayed: boolean } | Failure;
export type StartResult =
  | { readonly ok: true; readonly state: OrchestratorState; readonly run: RunRecord; readonly replayed: boolean }
  | Failure;
export type RunResult = { readonly ok: true; readonly state: OrchestratorState; readonly run: RunRecord } | Failure;

export type StartInput = {
  readonly request: DispatchRequest;
  readonly evidence: DispatchEvidence;
  readonly state: OrchestratorState;
  readonly limits: ApprovedLimits;
  /** What asked for the start. Only `owner_start` launches; a sync, snapshot, schedule or webhook never does. */
  readonly trigger: string;
  /** ISO 8601, injected: the module reads no clock. */
  readonly now: string;
  /** The id of the run a start creates, injected: the module draws no random value. */
  readonly runId: string;
};
export type RetryInput = Omit<StartInput, 'trigger' | 'runId'> & { readonly runId: string };

export const emptyState = (): OrchestratorState => ({ receipts: [], runs: [] });

const SHA = /^[0-9a-f]{40}$/;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const positiveInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
// Strict ISO 8601 with a zone (`Z` or a numeric offset): a zone-less or loose string is not a time.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const isTime = (value: unknown): value is string =>
  typeof value === 'string' && ISO_TIME.test(value) && !Number.isNaN(Date.parse(value));
const fail = (...errors: OrchestratorError[]): Failure => ({ ok: false, errors });
const failed = (): Failure => fail({ code: 'orchestrator_failed' });
const invalid = (id?: string): Failure =>
  fail(id === undefined ? { code: 'invalid_input' } : { code: 'invalid_input', id });

const BOUND = ['previewDigest', 'budgetPolicyId', 'planReference'] as const;
const isReceipt = (value: unknown): value is OwnerIntent & { consumed: boolean } =>
  isObject(value) &&
  (['operationId', 'packageKey', 'provider', 'baseSha', 'subject', 'expiresAt'] as const).every((key) =>
    text(value[key]),
  ) &&
  BOUND.every((key) => text(value[key])) &&
  typeof value.consumed === 'boolean';
const isRun = (value: unknown): value is RunRecord =>
  isObject(value) &&
  (['runId', 'operationId', 'packageKey', 'provider', 'baseSha', ...BOUND] as const).every((key) => text(value[key])) &&
  RUN_STATUSES.includes(value.status as RunStatus) &&
  positiveInt(value.fence) &&
  positiveInt(value.attempts) &&
  typeof value.leaseExpiresAtMs === 'number' &&
  Number.isFinite(value.leaseExpiresAtMs);
const isShape = (value: unknown): value is OrchestratorState =>
  isObject(value) &&
  Array.isArray(value.receipts) &&
  value.receipts.every(isReceipt) &&
  Array.isArray(value.runs) &&
  value.runs.every(isRun);
const unique = (values: readonly string[]) => new Set(values).size === values.length;
/**
 * A state is well formed and consistent: at most one active run, no repeated run id or operation id, and a receipt is
 * consumed exactly when a run for its operation exists. States built by these functions always are; a hand-built or
 * damaged one is `invalid_state`. The database unique index is the final guard of the single active run.
 */
const isState = (value: unknown): value is OrchestratorState =>
  isShape(value) &&
  value.runs.filter((run) => ACTIVE_STATUSES.includes(run.status)).length <= 1 &&
  unique(value.runs.map((run) => run.runId)) &&
  unique(value.runs.map((run) => run.operationId)) &&
  unique(value.receipts.map((receipt) => receipt.operationId)) &&
  value.receipts.every(
    (receipt) => receipt.consumed === value.runs.some((run) => run.operationId === receipt.operationId),
  ) &&
  value.runs.every((run) => value.receipts.some((receipt) => receipt.operationId === run.operationId));
const badState = (): Failure => fail({ code: 'invalid_state' });
const isRequest = (value: unknown): value is DispatchRequest =>
  isObject(value) &&
  (['operationId', 'packageKey', 'provider'] as const).every((key) => text(value[key])) &&
  typeof value.baseSha === 'string' &&
  SHA.test(value.baseSha) &&
  BOUND.every((key) => text(value[key]));

/** Lease bounds, as the database states them (30 to 3600 seconds). */
const LEASE_SECONDS = { min: 30, max: 3600 } as const;

type Limits = { readonly ok: true; readonly limits: ApprovedLimits } | Failure;
function checkLimits(value: unknown): Limits {
  if (value === undefined) return fail({ code: 'limits_missing' });
  if (
    !isObject(value) ||
    typeof value.approved !== 'boolean' ||
    !positiveInt(value.maxAttempts) ||
    !positiveInt(value.leaseSeconds) ||
    value.leaseSeconds < LEASE_SECONDS.min ||
    value.leaseSeconds > LEASE_SECONDS.max
  ) {
    return fail({ code: 'limits_invalid' });
  }
  if (!value.approved) return fail({ code: 'limits_unapproved' });
  return { ok: true, limits: value as ApprovedLimits };
}

const isActive = (run: RunRecord) => ACTIVE_STATUSES.includes(run.status);
const replaceRun = (state: OrchestratorState, next: RunRecord): OrchestratorState => ({
  receipts: state.receipts,
  runs: state.runs.map((run) => (run.runId === next.runId ? next : run)),
});

/**
 * The evidence the WS-21 engine decides on: the caller's, except that the owner intents and the single global lock are
 * the orchestrator's own (a caller cannot claim a free lock or an unused receipt). `unconsume` re-opens one operation's
 * receipt for a retry, which its own start already consumed.
 */
function engineEvidence(evidence: unknown, state: OrchestratorState, now: string, unconsume?: string) {
  const holder = state.runs.find(isActive);
  return {
    ...(evidence as DispatchEvidence),
    intents: {
      value: state.receipts.map((receipt) =>
        receipt.operationId === unconsume ? { ...receipt, consumed: false } : receipt,
      ),
      sources: ['orchestrator:receipts'],
    },
    lock: { value: holder ? holder.packageKey : null, sources: ['orchestrator:lock'] },
    asOf: now,
  } satisfies DispatchEvidence;
}

function newRun(request: DispatchRequest, runId: string, attempts: number, fence: number, expiresAtMs: number) {
  return {
    runId,
    operationId: request.operationId,
    packageKey: request.packageKey,
    provider: request.provider,
    baseSha: request.baseSha,
    previewDigest: request.previewDigest as string,
    budgetPolicyId: request.budgetPolicyId as string,
    planReference: request.planReference as string,
    status: 'starting',
    fence,
    attempts,
    leaseExpiresAtMs: expiresAtMs,
  } satisfies RunRecord;
}
const sameRequest = (run: RunRecord, request: DispatchRequest) =>
  run.packageKey === request.packageKey &&
  run.provider === request.provider &&
  run.baseSha === request.baseSha &&
  BOUND.every((key) => run[key] === request[key]);

/**
 * Record an owner intent receipt (WS-AC-23-01): bound to a preview digest, budget policy and plan reference, with an
 * expiry in the future, never pre-consumed. The same operation id with the same content is an idempotent replay; with
 * different content it is a conflict. A receipt is single-use: `startRun` consumes it.
 */
export function recordIntent(state: OrchestratorState, intent: OwnerIntent, now: string): RecordResult {
  try {
    if (!isState(state)) return badState();
    if (!isTime(now) || !isObject(intent)) return invalid();
    const given: Record<string, unknown> = intent;
    if (!BOUND.every((key) => text(given[key]))) return fail({ code: 'intent_unbound' });
    if (
      !(['operationId', 'packageKey', 'provider', 'subject'] as const).every((key) => text(given[key])) ||
      typeof given.baseSha !== 'string' ||
      !SHA.test(given.baseSha) ||
      !isTime(given.expiresAt) ||
      given.consumed === true
    ) {
      return fail({ code: 'invalid_intent' });
    }
    const receipt = { ...intent, consumed: false } as OwnerIntent & { consumed: boolean };
    const existing = state.receipts.find((candidate) => candidate.operationId === receipt.operationId);
    if (existing) {
      const same = (Object.keys(receipt) as (keyof typeof receipt)[]).every(
        (key) => key === 'consumed' || existing[key] === receipt[key],
      );
      return same ? { ok: true, state, replayed: true } : fail({ code: 'operation_conflict', id: receipt.operationId });
    }
    if (Date.parse(receipt.expiresAt as string) <= Date.parse(now)) return fail({ code: 'intent_expired' });
    return { ok: true, state: { receipts: [...state.receipts, receipt], runs: state.runs }, replayed: false };
  } catch {
    return failed();
  }
}

/**
 * Start one run, as a state transition only (WS-AC-23-01..06, WS-AC-OPS-03, WS-AC-OPS-06). In order: only the owner's
 * explicit start triggers; a repeated operation id replays the run it made and never starts a second; then the start
 * needs approved limits, a free global lock (any active run, ambiguous and cancel-pending included, on any provider
 * blocks it) and a WS-21 allow, with the receipt consumed by the transition. A refused start changes nothing.
 */
export function startRun(input: StartInput): StartResult {
  try {
    if (!isObject(input)) return invalid();
    const { request, evidence, state, limits, trigger, now, runId } = input;
    if (trigger !== OWNER_START) return fail({ code: 'automatic_launch_denied' });
    if (!isState(state)) return badState();
    if (!isRequest(request) || !isObject(evidence) || !isTime(now) || !text(runId)) return invalid();
    const prior = state.runs.find((run) => run.operationId === request.operationId);
    if (prior) {
      return sameRequest(prior, request)
        ? { ok: true, state, run: prior, replayed: true }
        : fail({ code: 'operation_conflict', id: request.operationId });
    }
    const errors: OrchestratorError[] = [];
    if (state.runs.some((run) => run.runId === runId)) errors.push({ code: 'run_id_in_use', id: runId });
    const holder = state.runs.find(isActive);
    if (holder) errors.push({ code: 'locked', id: holder.packageKey });
    const checked = checkLimits(limits);
    if (!checked.ok) errors.push(...checked.errors);
    const decision = evaluateDispatch(request, engineEvidence(evidence, state, now));
    if (decision.decision !== 'allow') errors.push({ code: 'not_eligible', reasons: decision.reasons });
    if (errors.length || !checked.ok) return { ok: false, errors };
    const run = newRun(request, runId, 1, 1, Date.parse(now) + checked.limits.leaseSeconds * 1000);
    const next: OrchestratorState = {
      receipts: state.receipts.map((receipt) =>
        receipt.operationId === request.operationId ? { ...receipt, consumed: true } : receipt,
      ),
      runs: [...state.runs, run],
    };
    return { ok: true, state: next, run, replayed: false };
  } catch {
    return failed();
  }
}

/**
 * Take a new lease on an active run once the previous one has run out (WS-AC-23-05). The fence grows by one, so a
 * callback of the earlier holder is stale. Needs approved limits.
 */
export function takeLease(
  state: OrchestratorState,
  input: { readonly runId: string; readonly limits: ApprovedLimits },
  now: string,
): RunResult {
  try {
    if (!isState(state)) return badState();
    if (!isObject(input) || !text(input.runId) || !isTime(now)) return invalid();
    const checked = checkLimits(input.limits);
    if (!checked.ok) return checked;
    const run = state.runs.find((candidate) => candidate.runId === input.runId);
    if (!run) return fail({ code: 'run_not_found', id: input.runId });
    if (!isActive(run)) return fail({ code: 'run_closed', id: run.runId });
    const time = Date.parse(now);
    if (run.leaseExpiresAtMs > time) return fail({ code: 'lease_held', id: run.runId });
    const next = { ...run, fence: run.fence + 1, leaseExpiresAtMs: time + checked.limits.leaseSeconds * 1000 };
    return { ok: true, state: replaceRun(state, next), run: next };
  } catch {
    return failed();
  }
}

/**
 * Apply one provider-side event to a run (a callback or a reconciliation). The fence must be the run's current one: a
 * lower one is a delayed or stale callback (`stale_fence`), a higher one was never issued (`invalid_fence`); the lease
 * must be unexpired; and the transition must be in the table. An ambiguous acknowledgement is resolved only by a
 * reconciliation event; cancellation is `cancel_pending` until `cancel_confirmed`.
 */
export function applyEvent(
  state: OrchestratorState,
  input: { readonly runId: string; readonly fence: number; readonly event: string },
  now: string,
): RunResult {
  try {
    if (!isState(state)) return badState();
    if (!isObject(input) || !text(input.runId) || !isTime(now)) return invalid();
    if (!EVENTS.includes(input.event as RunEvent)) return fail({ code: 'invalid_event' });
    if (!positiveInt(input.fence)) return fail({ code: 'invalid_fence' });
    const run = state.runs.find((candidate) => candidate.runId === input.runId);
    if (!run) return fail({ code: 'run_not_found', id: input.runId });
    if (input.fence < run.fence) return fail({ code: 'stale_fence', id: run.runId });
    if (input.fence > run.fence) return fail({ code: 'invalid_fence', id: run.runId });
    if (run.leaseExpiresAtMs <= Date.parse(now)) return fail({ code: 'lease_expired', id: run.runId });
    const status = TRANSITIONS[run.status][input.event as RunEvent];
    if (!status) return fail({ code: 'invalid_transition', id: run.runId });
    const next = { ...run, status };
    return { ok: true, state: replaceRun(state, next), run: next };
  } catch {
    return failed();
  }
}

/**
 * Retry a failed run (WS-AC-OPS-06): bounded by the approved attempt limit, refused while a start is ambiguous until
 * it is reconciled (WS-AC-23-04), and revalidated with the WS-21 engine on fresh evidence (the operation's own receipt,
 * consumed by its first start, still has to be unexpired and bound; one receipt covers the first start and its bounded
 * retries, and a retry does not consume it again). It takes a higher fence and a new lease.
 */
export function retryRun(input: RetryInput): RunResult {
  try {
    if (!isObject(input)) return invalid();
    const { request, evidence, state, limits, now, runId } = input;
    if (!isState(state)) return badState();
    if (!isRequest(request) || !isObject(evidence) || !isTime(now) || !text(runId)) return invalid();
    const run = state.runs.find((candidate) => candidate.runId === runId);
    if (!run) return fail({ code: 'run_not_found', id: runId });
    if (run.operationId !== request.operationId || !sameRequest(run, request)) {
      return fail({ code: 'operation_conflict', id: request.operationId });
    }
    if (run.status === 'ambiguous') return fail({ code: 'reconcile_required', id: run.runId });
    if (run.status !== 'failed') return fail({ code: 'not_retriable', id: run.runId });
    const checked = checkLimits(limits);
    if (!checked.ok) return checked;
    if (run.attempts >= checked.limits.maxAttempts) return fail({ code: 'retries_exhausted', id: run.runId });
    const decision = evaluateDispatch(request, engineEvidence(evidence, state, now, run.operationId));
    if (decision.decision !== 'allow') return fail({ code: 'not_eligible', reasons: decision.reasons });
    const next = {
      ...run,
      status: 'starting',
      fence: run.fence + 1,
      attempts: run.attempts + 1,
      leaseExpiresAtMs: Date.parse(now) + checked.limits.leaseSeconds * 1000,
    } satisfies RunRecord;
    return { ok: true, state: replaceRun(state, next), run: next };
  } catch {
    return failed();
  }
}
