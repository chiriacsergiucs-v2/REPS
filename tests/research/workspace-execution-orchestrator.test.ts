// WS-23 (DP-06): the execution orchestrator, queue and locking, as pure logic on fixtures. Owner decisions 2026-12-14:
// built like WS-21 and WS-22; no dispatch, workflow trigger, provider call, secret or scheduled start. A "start" here is
// only a state transition on a fixture. The database half (receipts, unique active lock, lease and fence) is checked in
// supabase/tests/workspace_execution_control.sql.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  ACTIVE_STATUSES,
  EVENTS,
  applyEvent,
  emptyState,
  recordIntent,
  retryRun,
  startRun,
  takeLease,
  type ApprovedLimits,
  type Failure,
  type OrchestratorState,
  type RunRecord,
} from '../../docs/research/dashboard/workspace/model/execution-orchestrator.ts';
import {
  REQUIRED_GATES,
  type CanonicalPackage,
  type DispatchEvidence,
  type DispatchRequest,
  type OwnerIntent,
} from '../../docs/research/dashboard/workspace/model/dispatch-eligibility.ts';

const MODULE = 'docs/research/dashboard/workspace/model/execution-orchestrator.ts';
const live = 'a'.repeat(40);
const T0 = '2026-12-14T10:00:00Z';
const T_LEASE_OVER = '2026-12-14T10:11:00Z';
const T_INTENT_OVER = '2026-12-14T12:00:01Z';
const bindings = { previewDigest: 'digest-1', budgetPolicyId: 'budget-1', planReference: 'plan-1' } as const;
const request: DispatchRequest = {
  operationId: 'op-1',
  packageKey: 'WP-044',
  provider: 'provider-a',
  baseSha: live,
  ...bindings,
};
const intent: OwnerIntent = {
  ...request,
  subject: 'owner-subject-1',
  expiresAt: '2026-12-14T12:00:00Z',
  consumed: false,
};
const limits: ApprovedLimits = { approved: true, maxAttempts: 2, leaseSeconds: 600 };
const pkg = (id: string, dependsOn: string[], acceptance: string[], tests: string[]): CanonicalPackage => ({
  id,
  dependsOn,
  acceptance,
  tests,
});

/** Every WS-21 input present and passing, except the intents and the lock, which the orchestrator derives itself. */
function evidence(): DispatchEvidence {
  return {
    liveMain: { value: live, sources: ['fixture:ws-20-snapshot'] },
    revision: live,
    packages: {
      value: new Map([
        ['WP-041', pkg('WP-041', [], ['AC-F001-01'], ['T-001'])],
        ['WP-042', pkg('WP-042', [], ['AC-F001-01'], ['T-001'])],
        ['WP-044', pkg('WP-044', ['WP-042', 'WP-041'], ['AC-F045-01'], ['T-131'])],
        ['WP-045', pkg('WP-045', [], ['AC-F045-01'], ['T-131'])],
      ]),
      sources: ['fixture:manifest'],
    },
    mapping: { value: new Map(), sources: ['fixture:mapping'] },
    productScope: { value: new Set(['WP-041', 'WP-042', 'WP-044', 'WP-045']), sources: ['fixture:scope'] },
    workspaceAuthorization: { value: new Set(), sources: ['fixture:ws-authorization'] },
    blockers: {
      value: new Map([
        ['WP-044', []],
        ['WP-045', []],
      ]),
      sources: ['fixture:blockers'],
    },
    ledger: {
      value: new Map([
        ['WP-041', { status: 'Done', verified: true }],
        ['WP-042', { status: 'Done', verified: true }],
        ['WP-044', { status: 'Not started', verified: null }],
        ['WP-045', { status: 'Not started', verified: null }],
      ]),
      sources: ['fixture:ledger'],
    },
    registry: {
      value: { acceptance: new Set(['AC-F001-01', 'AC-F045-01']), tests: new Set(['T-001', 'T-131']) },
      sources: ['fixture:registry'],
    },
    ownerSubject: { value: 'owner-subject-1', sources: ['fixture:owner-binding'] },
    providers: { value: new Set(['provider-a', 'provider-b']), sources: ['fixture:providers'] },
    entitlements: {
      value: new Map([
        ['provider-a', 'verified'],
        ['provider-b', 'verified'],
      ]),
      sources: ['fixture:entitlements'],
    },
    budget: {
      value: { id: 'budget-1', approved: true, providers: ['provider-a', 'provider-b'], perRunCap: 1, remaining: 9 },
      sources: ['fixture:budget'],
    },
    approvals: { value: REQUIRED_GATES.map((id) => ({ id, passed: true })), sources: ['fixture:gates'] },
  };
}

function must<T extends { ok: boolean }>(result: T): Extract<T, { ok: true }> {
  if (!result.ok) throw new Error(`expected ok, got ${JSON.stringify(result)}`);
  return result as Extract<T, { ok: true }>;
}
function codes(result: { ok: boolean }): string[] {
  if (result.ok) throw new Error('expected a failure');
  return (result as Failure).errors.map((error) => error.code);
}
const withIntent = (state: OrchestratorState, over: Partial<OwnerIntent> = {}): OrchestratorState =>
  must(recordIntent(state, { ...intent, ...over }, T0)).state;
const base = (): OrchestratorState => withIntent(emptyState());
const other: DispatchRequest = { ...request, operationId: 'op-2', packageKey: 'WP-045', provider: 'provider-b' };
const otherIntent: Partial<OwnerIntent> = { operationId: 'op-2', packageKey: 'WP-045', provider: 'provider-b' };
const start = (state: OrchestratorState, over: Record<string, unknown> = {}) =>
  startRun({
    request,
    evidence: evidence(),
    state,
    limits,
    trigger: 'owner_start',
    now: T0,
    runId: 'run-1',
    ...over,
  } as Parameters<typeof startRun>[0]);
const started = () => must(start(base()));
const run = (state: OrchestratorState, id = 'run-1'): RunRecord => {
  const found = state.runs.find((candidate) => candidate.runId === id);
  if (!found) throw new Error('no run');
  return found;
};
const apply = (state: OrchestratorState, event: string, fence: number, now = T0, runId = 'run-1') =>
  applyEvent(state, { runId, fence, event } as Parameters<typeof applyEvent>[1], now);

describe('WS-23 execution orchestrator, queue and locking', () => {
  it('WS-T-23 starts one run from one owner intent as a state transition only, deterministically and purely', () => {
    const state = base();
    const before = JSON.stringify(state);
    const result = must(start(state));
    expect(result.replayed).toBe(false);
    expect(result.run).toMatchObject({
      runId: 'run-1',
      operationId: 'op-1',
      packageKey: 'WP-044',
      provider: 'provider-a',
      baseSha: live,
      status: 'starting',
      fence: 1,
      attempts: 1,
      leaseExpiresAtMs: Date.parse(T0) + 600_000,
    });
    // The receipt is consumed by the start; the input state is not mutated.
    expect(result.state.receipts[0]).toMatchObject({ operationId: 'op-1', consumed: true });
    expect(JSON.stringify(state)).toBe(before);
    expect(start(state)).toEqual(start(state));
    // Pure: one import (the WS-21 engine), no network, process, file, clock, randomness or provider call.
    const source = readFileSync(MODULE, 'utf8');
    expect([...source.matchAll(/^import [^;]* from '([^']+)';$/gm)].map((match) => match[1])).toEqual([
      './dispatch-eligibility.ts',
    ]);
    for (const token of [
      'fetch(',
      'XMLHttpRequest',
      'WebSocket',
      'EventSource',
      'sendBeacon',
      'process.',
      'require(',
      'import(',
      'node:',
      'Date.now',
      'new Date(',
      'Math.random',
      'crypto',
      'supabase',
      'setTimeout',
      'setInterval',
      'dispatch(',
    ]) {
      expect(source).not.toContain(token);
    }
  });

  it('WS-T-23-01 requires a valid owner intent receipt: present, bound, unexpired, unused and the same operation', () => {
    // No receipt at all.
    expect(codes(start(emptyState()))).toContain('not_eligible');
    const denied = start(emptyState());
    if (denied.ok) throw new Error('expected denial');
    expect(denied.errors[0]?.reasons?.map((reason) => reason.code)).toContain('owner_intent_missing');
    expect(emptyState().runs).toEqual([]);
    // A receipt for another package, provider or base does not authorize this request.
    for (const over of [{ packageKey: 'WP-045' }, { provider: 'provider-b' }, { baseSha: 'c'.repeat(40) }]) {
      const result = start(withIntent(emptyState(), over));
      expect(result.ok).toBe(false);
      if (!result.ok)
        expect(result.errors[0]?.reasons?.map((reason) => reason.code)).toContain('owner_intent_mismatch');
    }
    // Bindings: a receipt bound to another preview, budget policy or plan does not authorize.
    for (const binding of ['previewDigest', 'budgetPolicyId', 'planReference'] as const) {
      const result = start(withIntent(emptyState(), { [binding]: 'other' }));
      expect(result.ok).toBe(false);
      if (!result.ok)
        expect(result.errors[0]?.reasons?.map((reason) => reason.code)).toContain('owner_intent_mismatch');
    }
    // Expired at the time of the start.
    const expired = start(base(), { now: T_INTENT_OVER });
    expect(codes(expired)).toContain('not_eligible');
    if (!expired.ok) expect(expired.errors[0]?.reasons?.map((reason) => reason.code)).toContain('owner_intent_expired');
    // A receipt is recorded only when bound and unexpired.
    const unbound = Object.fromEntries(Object.entries(intent).filter(([key]) => key !== 'previewDigest'));
    expect(codes(recordIntent(emptyState(), unbound as unknown as OwnerIntent, T0))).toEqual(['intent_unbound']);
    expect(codes(recordIntent(emptyState(), intent, T_INTENT_OVER))).toEqual(['intent_expired']);
    expect(codes(recordIntent(emptyState(), { ...intent, expiresAt: 'soon' }, T0))).toEqual(['invalid_intent']);
    expect(codes(recordIntent(emptyState(), { ...intent, consumed: true }, T0))).toEqual(['invalid_intent']);
    // Single use: after a start, the same receipt cannot start another run once the first is over.
    const first = started().state;
    const done = must(apply(must(apply(first, 'acknowledged', 1)).state, 'succeeded', 1)).state;
    const again = start(done, { runId: 'run-2', request: { ...request } });
    // Same operation id: an idempotent replay, never a second run.
    expect(must(again).replayed).toBe(true);
    expect(must(again).state.runs).toHaveLength(1);
    // A fresh operation id carrying the consumed receipt's content has no receipt of its own.
    const reuse = start(done, { runId: 'run-2', request: { ...request, operationId: 'op-9' } });
    expect(codes(reuse)).toContain('not_eligible');
    // The consumed flag is the state's, not the caller's: recording the receipt again does not re-open it.
    const rerecorded = must(recordIntent(done, { ...intent, consumed: false }, T0));
    expect(rerecorded.replayed).toBe(true);
    expect(rerecorded.state.receipts[0]?.consumed).toBe(true);
  });

  it('WS-T-23-02 and WS-T-OPS-03 allow one active run globally, across providers, however often a start repeats', () => {
    const one = started().state;
    const two = withIntent(one, otherIntent);
    // A different package on a different provider is refused while any run is active.
    const second = start(two, { request: other, runId: 'run-2' });
    expect(codes(second)).toContain('locked');
    if (!second.ok) expect(second.errors.find((error) => error.code === 'locked')?.id).toBe('WP-044');
    // The refused start did not consume its receipt or create a run.
    expect(two.runs).toHaveLength(1);
    expect(two.receipts.find((receipt) => receipt.operationId === 'op-2')?.consumed).toBe(false);
    // Repeated and cross-provider starts, in any order: still one active run.
    let state = two;
    for (let index = 0; index < 5; index += 1) {
      const provider = index % 2 ? 'provider-a' : 'provider-b';
      const operationId = `op-r${index}`;
      state = withIntent(state, { operationId, provider, packageKey: 'WP-045' });
      const result = start(state, {
        request: { ...request, operationId, provider, packageKey: 'WP-045' },
        runId: `run-r${index}`,
      });
      expect(codes(result)).toContain('locked');
    }
    expect(state.runs.filter((candidate) => ACTIVE_STATUSES.includes(candidate.status))).toHaveLength(1);
    // Every non-terminal status holds the lock: ambiguous and cancel pending included.
    const ambiguous = must(apply(one, 'ambiguous', 1)).state;
    expect(codes(start(withIntent(ambiguous, otherIntent), { request: other, runId: 'run-2' }))).toContain('locked');
    const pending = must(apply(must(apply(one, 'acknowledged', 1)).state, 'cancel_requested', 1)).state;
    expect(codes(start(withIntent(pending, otherIntent), { request: other, runId: 'run-2' }))).toContain('locked');
    // A terminal run frees the lock; the next owner-started run proceeds.
    const done = must(apply(must(apply(one, 'acknowledged', 1)).state, 'succeeded', 1)).state;
    const next = must(start(withIntent(done, otherIntent), { request: other, runId: 'run-2' }));
    expect(next.run.runId).toBe('run-2');
    expect(next.state.runs.filter((candidate) => ACTIVE_STATUSES.includes(candidate.status))).toHaveLength(1);
    // The lock is read from the state, not from caller evidence: a caller claiming a free lock changes nothing.
    const forged = { ...evidence(), lock: { value: null, sources: ['forged'] } };
    expect(codes(start(two, { request: other, runId: 'run-2', evidence: forged }))).toContain('locked');
  });

  it('WS-T-23-03 and WS-T-OPS-03 make a repeated operation id an idempotent replay that never starts a second run', () => {
    const first = started();
    const replay = must(start(first.state, { runId: 'run-other' }));
    expect(replay.replayed).toBe(true);
    expect(replay.run).toEqual(first.run);
    expect(replay.state).toEqual(first.state);
    expect(replay.state.runs).toHaveLength(1);
    // A replay also holds when the run has moved on (running, ambiguous): it reports the run, changes nothing.
    const running = must(apply(first.state, 'acknowledged', 1)).state;
    expect(must(start(running, { runId: 'run-other' })).run.status).toBe('running');
    const ambiguous = must(apply(first.state, 'ambiguous', 1)).state;
    const replayed = must(start(ambiguous, { runId: 'run-other' }));
    expect(replayed.run.status).toBe('ambiguous');
    expect(replayed.state.runs).toHaveLength(1);
    // The same operation id carrying a different request is a conflict, never a second run.
    for (const over of [{ packageKey: 'WP-045' }, { provider: 'provider-b' }, { previewDigest: 'x' }]) {
      const conflict = start(first.state, { request: { ...request, ...over }, runId: 'run-other' });
      expect(codes(conflict)).toEqual(['operation_conflict']);
    }
    // Replaying a receipt is idempotent too: same content is the same state, a different content is a conflict.
    const recorded = base();
    expect(must(recordIntent(recorded, intent, T0)).replayed).toBe(true);
    expect(must(recordIntent(recorded, intent, T0)).state).toEqual(recorded);
    expect(codes(recordIntent(recorded, { ...intent, expiresAt: '2026-12-14T11:00:00Z' }, T0))).toEqual([
      'operation_conflict',
    ]);
    // Run ids are not reused for a different operation.
    const clash = start(withIntent(first.state, otherIntent), { request: other, runId: 'run-1' });
    expect(codes(clash)).toContain('locked');
  });

  it('WS-T-23-04 and WS-T-OPS-03 keep an ambiguous acknowledgement locked and reconcile it before any retry', () => {
    const first = started().state;
    const ambiguous = must(apply(first, 'ambiguous', 1)).state;
    expect(run(ambiguous).status).toBe('ambiguous');
    // Retry is refused until reconciled, however eligible the request; no new run, no attempt counted.
    const early = retryRun({ state: ambiguous, runId: 'run-1', request, evidence: evidence(), limits, now: T0 });
    expect(codes(early)).toEqual(['reconcile_required']);
    // A new start of the same or another package is refused too (lock held).
    expect(codes(start(withIntent(ambiguous, otherIntent), { request: other, runId: 'run-2' }))).toContain('locked');
    // Only a reconciliation event moves it: found running, or found not started (a failure that frees the lock).
    expect(run(must(apply(ambiguous, 'reconciled_running', 1)).state).status).toBe('running');
    const notStarted = must(apply(ambiguous, 'reconciled_not_started', 1)).state;
    expect(run(notStarted).status).toBe('failed');
    // A reconciliation event is valid only from ambiguous.
    expect(codes(apply(first, 'reconciled_running', 1))).toEqual(['invalid_transition']);
    expect(codes(apply(first, 'reconciled_not_started', 1))).toEqual(['invalid_transition']);
    // After reconciliation, a bounded retry revalidates and proceeds with a higher fence.
    const retry = must(retryRun({ state: notStarted, runId: 'run-1', request, evidence: evidence(), limits, now: T0 }));
    expect(retry.run).toMatchObject({ status: 'starting', attempts: 2, fence: 2 });
  });

  it('WS-T-23-05 gives each lease a higher fence and rejects a delayed or stale callback', () => {
    const first = started().state;
    // The lease is held until it expires.
    expect(codes(takeLease(first, { runId: 'run-1', limits }, T0))).toEqual(['lease_held']);
    const second = must(takeLease(first, { runId: 'run-1', limits }, T_LEASE_OVER)).state;
    expect(run(second)).toMatchObject({ fence: 2, leaseExpiresAtMs: Date.parse(T_LEASE_OVER) + 600_000 });
    // The callback of the earlier holder (fence 1) arrives late: rejected, nothing changes.
    const late = apply(second, 'acknowledged', 1, T_LEASE_OVER);
    expect(codes(late)).toEqual(['stale_fence']);
    expect(run(second).status).toBe('starting');
    // A callback from the future (a fence never issued) is rejected, not accepted.
    expect(codes(apply(second, 'acknowledged', 3, T_LEASE_OVER))).toEqual(['invalid_fence']);
    // Not an integer, zero, negative or missing: invalid, never accepted.
    for (const fence of [0, -1, 1.5, Number.NaN, '2' as unknown as number, undefined as unknown as number]) {
      expect(codes(apply(second, 'acknowledged', fence, T_LEASE_OVER)).length).toBeGreaterThan(0);
    }
    // The current holder succeeds.
    expect(run(must(apply(second, 'acknowledged', 2, T_LEASE_OVER)).state).status).toBe('running');
    // A callback with the right fence after the lease ran out is refused until the lease is taken again.
    expect(codes(apply(first, 'acknowledged', 1, T_LEASE_OVER))).toEqual(['lease_expired']);
    // The fence only grows: across leases and across a retry.
    const failed = must(apply(second, 'failed', 2, T_LEASE_OVER)).state;
    const retried = must(
      retryRun({ state: failed, runId: 'run-1', request, evidence: evidence(), limits, now: T_LEASE_OVER }),
    );
    expect(retried.run.fence).toBe(3);
    // A lease can be taken only on an active run, and only under approved limits.
    expect(codes(takeLease(failed, { runId: 'run-1', limits }, T_LEASE_OVER))).toEqual(['run_closed']);
    expect(codes(takeLease(first, { runId: 'run-1', limits: { ...limits, approved: false } }, T_LEASE_OVER))).toEqual([
      'limits_unapproved',
    ]);
    expect(codes(takeLease(first, { runId: 'nope', limits }, T_LEASE_OVER))).toEqual(['run_not_found']);
  });

  it('WS-T-23-06 never launches from a sync, snapshot or any trigger other than the explicit owner start', () => {
    const state = base();
    const before = JSON.stringify(state);
    for (const trigger of ['sync', 'snapshot', 'schedule', 'webhook', 'ready', 'next_ready', '', 'OWNER_START']) {
      const result = start(state, { trigger });
      expect(codes(result)).toEqual(['automatic_launch_denied']);
    }
    for (const trigger of [undefined, null, 7, {}]) {
      expect(codes(start(state, { trigger })).length).toBeGreaterThan(0);
    }
    // Everything else is eligible and a receipt exists: still no run, and the receipt is not consumed.
    expect(JSON.stringify(state)).toBe(before);
    expect(state.runs).toEqual([]);
    // Sync-shaped events are not run events.
    const first = started().state;
    for (const event of ['sync', 'snapshot', 'synced', 'launch', 'start', 'dispatch']) {
      expect(codes(apply(first, event, 1))).toEqual(['invalid_event']);
    }
    expect(EVENTS).not.toContain('sync');
    // The explicit owner start does launch.
    expect(must(start(state, { trigger: 'owner_start' })).run.status).toBe('starting');
  });

  it('WS-T-OPS-06 starts nothing without approved limits and bounds retries that revalidate eligibility', () => {
    const state = base();
    for (const bad of [undefined, null, 'ok', {}, { ...limits, approved: false }]) {
      const result = start(state, { limits: bad });
      expect(result.ok).toBe(false);
      expect(codes(result)).toEqual([
        bad === undefined
          ? 'limits_missing'
          : bad && typeof bad === 'object' && 'approved' in bad
            ? 'limits_unapproved'
            : 'limits_invalid',
      ]);
    }
    for (const bad of [
      { ...limits, maxAttempts: 0 },
      { ...limits, maxAttempts: 1.5 },
      { ...limits, leaseSeconds: 0 },
      { ...limits, leaseSeconds: Number.POSITIVE_INFINITY },
      { approved: true, maxAttempts: 2 },
    ]) {
      expect(codes(start(state, { limits: bad }))).toEqual(['limits_invalid']);
    }
    // Unapproved budget evidence denies through the engine as well.
    const noBudget = { ...evidence(), budget: undefined };
    expect(codes(start(state, { evidence: noBudget }))).toEqual(['not_eligible']);
    expect(state.runs).toEqual([]);

    // Retries are bounded by the approved limit and each is revalidated with fresh evidence.
    const failed = must(apply(started().state, 'failed', 1)).state;
    const retry = (s: OrchestratorState, over: Record<string, unknown> = {}) =>
      retryRun({ state: s, runId: 'run-1', request, evidence: evidence(), limits, now: T0, ...over } as Parameters<
        typeof retryRun
      >[0]);
    const second = must(retry(failed));
    expect(second.run).toMatchObject({ attempts: 2, status: 'starting', fence: 2 });
    const failedAgain = must(apply(second.state, 'failed', 2)).state;
    expect(codes(retry(failedAgain))).toEqual(['retries_exhausted']);
    // Revalidation: a stale live main, an expired receipt or a withdrawn budget denies the retry.
    expect(
      codes(retry(failed, { evidence: { ...evidence(), liveMain: { value: 'b'.repeat(40), sources: ['x'] } } })),
    ).toEqual(['not_eligible']);
    expect(codes(retry(failed, { now: T_INTENT_OVER }))).toEqual(['not_eligible']);
    expect(codes(retry(failed, { evidence: noBudget }))).toEqual(['not_eligible']);
    expect(codes(retry(failed, { limits: { ...limits, approved: false } }))).toEqual(['limits_unapproved']);
    // Another run holding the lock blocks the retry; only a failed run is retried.
    const blocker = withIntent(failed, otherIntent);
    const holding = must(start(blocker, { request: other, runId: 'run-2' })).state;
    expect(codes(retry(holding))).toContain('not_eligible');
    expect(codes(retry(started().state))).toEqual(['not_retriable']);
    expect(codes(retry(failed, { request: { ...request, operationId: 'op-x' } }))).toEqual(['operation_conflict']);
    expect(codes(retry(failed, { runId: 'nope' }))).toEqual(['run_not_found']);

    // Cancellation stays pending, and keeps the lock, until the provider confirms it.
    const running = must(apply(started().state, 'acknowledged', 1)).state;
    const pending = must(apply(running, 'cancel_requested', 1)).state;
    expect(run(pending).status).toBe('cancel_pending');
    expect(codes(start(withIntent(pending, otherIntent), { request: other, runId: 'run-2' }))).toContain('locked');
    expect(codes(apply(running, 'cancel_confirmed', 1))).toEqual(['invalid_transition']);
    expect(codes(retry(pending))).toEqual(['not_retriable']);
    const cancelled = must(apply(pending, 'cancel_confirmed', 1)).state;
    expect(run(cancelled).status).toBe('cancelled');
    // Confirmed, the lock is free; a cancelled run is not retried.
    expect(must(start(withIntent(cancelled, otherIntent), { request: other, runId: 'run-2' })).run.runId).toBe('run-2');
    expect(codes(retry(cancelled))).toEqual(['not_retriable']);
    // A closed run takes no more events.
    expect(codes(apply(cancelled, 'succeeded', 1))).toEqual(['invalid_transition']);
  });

  it('WS-T-23 fails closed, never by throwing, on malformed state, request, evidence or limits', () => {
    const hostile = {
      get runs(): never {
        throw new Error('boom');
      },
    };
    for (const state of [
      undefined,
      null,
      7,
      'x',
      [],
      {},
      { receipts: [], runs: 'x' },
      { receipts: [{}], runs: [] },
      hostile,
    ]) {
      const result = start(state as unknown as OrchestratorState);
      expect(result.ok).toBe(false);
      expect(codes(result).length).toBeGreaterThan(0);
    }
    for (const bad of [undefined, null, 7, {}, { ...request, baseSha: 'short' }, { ...request, operationId: '' }]) {
      expect(start(base(), { request: bad }).ok).toBe(false);
    }
    expect(start(base(), { evidence: null }).ok).toBe(false);
    expect(start(base(), { evidence: undefined }).ok).toBe(false);
    expect(start(base(), { now: 'tomorrow' }).ok).toBe(false);
    expect(start(base(), { runId: '' }).ok).toBe(false);
    expect(start(base(), { runId: 7 }).ok).toBe(false);
    expect(codes(apply(started().state, 'acknowledged', 1, 'never'))).toEqual(['invalid_input']);
    expect(applyEvent(started().state, null as never, T0).ok).toBe(false);
    expect(takeLease(null as never, null as never, T0).ok).toBe(false);
    expect(retryRun(null as never).ok).toBe(false);
    expect(recordIntent(null as never, null as never, T0).ok).toBe(false);
    expect(codes(apply(started().state, 'acknowledged', 1, T0, 'nope'))).toEqual(['run_not_found']);
    // A run id already used by another operation is not reused.
    const first = started().state;
    const done = must(apply(must(apply(first, 'acknowledged', 1)).state, 'succeeded', 1)).state;
    expect(codes(start(withIntent(done, otherIntent), { request: other, runId: 'run-1' }))).toEqual(['run_id_in_use']);
  });

  it('WS-T-23 rejects an inconsistent state as invalid_state: two active runs, repeats, or a receipt and run out of step', () => {
    const one = started().state;
    const run1 = run(one);
    const bad: unknown[] = [
      { ...one, runs: [run1, { ...run1, runId: 'run-2', operationId: 'op-2' }] },
      { ...one, runs: [run1, { ...run1, status: 'failed' }] },
      { ...one, runs: [run1, { ...run1, runId: 'run-2', status: 'failed' }] },
      { ...one, receipts: [...one.receipts, ...one.receipts] },
      { ...one, receipts: [{ ...one.receipts[0], consumed: false }] },
      { ...one, runs: [] },
      { ...one, runs: [{ ...run1, operationId: 'op-none' }] },
    ];
    for (const state of bad) {
      expect(codes(start(state as OrchestratorState, { request: other, runId: 'run-9' }))).toEqual(['invalid_state']);
      expect(codes(apply(state as OrchestratorState, 'acknowledged', 1))).toEqual(['invalid_state']);
      expect(codes(takeLease(state as OrchestratorState, { runId: 'run-1', limits }, T_LEASE_OVER))).toEqual([
        'invalid_state',
      ]);
      expect(codes(recordIntent(state as OrchestratorState, intent, T0))).toEqual(['invalid_state']);
    }
  });

  it('WS-T-23 accepts only strict ISO 8601 times with a zone and approved lease bounds', () => {
    for (const now of [
      '2026-12-14T10:00:00',
      '2026-12-14',
      'Dec 14 2026 10:00 UTC',
      '2026-12-14 10:00:00Z',
      '10:00',
      '',
    ]) {
      expect(codes(start(base(), { now }))).toEqual(['invalid_input']);
    }
    for (const now of ['2026-12-14T10:00:00Z', '2026-12-14T12:00:00+02:00', '2026-12-14T10:00:00.250Z']) {
      expect(start(base(), { now }).ok).toBe(true);
    }
    expect(codes(recordIntent(emptyState(), { ...intent, expiresAt: '2099-01-01T00:00:00' }, T0))).toEqual([
      'invalid_intent',
    ]);
    // The lease range mirrors the database: 30 to 3600 seconds.
    for (const leaseSeconds of [29, 3601]) {
      expect(codes(start(base(), { limits: { ...limits, leaseSeconds } }))).toEqual(['limits_invalid']);
    }
    for (const leaseSeconds of [30, 3600]) {
      expect(start(base(), { limits: { ...limits, leaseSeconds } }).ok).toBe(true);
    }
  });

  it('WS-T-OPS-06 covers the first start and its bounded retries with one receipt: a retry leaves it consumed', () => {
    const failed = must(apply(started().state, 'failed', 1)).state;
    const retried = must(retryRun({ state: failed, runId: 'run-1', request, evidence: evidence(), limits, now: T0 }));
    expect(retried.state.receipts).toEqual(failed.receipts);
    expect(retried.state.receipts[0]?.consumed).toBe(true);
  });
});
