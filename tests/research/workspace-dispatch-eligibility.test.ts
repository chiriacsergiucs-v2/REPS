// WS-21 (DP-06): the execution-readiness and authorization engine, on fixtures and on the full published dataset.
// Owner decision 2026-12-14: pure and fixture-driven; a missing input denies. Nothing here dispatches or calls out.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import type { SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import { workspaceReadiness } from '../../docs/research/dashboard/app/src/workspaceList.ts';
import {
  CHECKS,
  DISPATCH_SOURCES,
  evaluateDispatch,
  REQUIRED_GATES,
  registryIds,
  repositoryDispatchEvidence,
  type BudgetPolicy,
  type CanonicalPackage,
  type CheckId,
  type CheckState,
  type DispatchEvidence,
  type DispatchRequest,
  type OwnerIntent,
  type Reason,
} from '../../docs/research/dashboard/workspace/model/dispatch-eligibility.ts';

const MODULE = 'docs/research/dashboard/workspace/model/dispatch-eligibility.ts';
const live = 'a'.repeat(40);
const stale = 'b'.repeat(40);
const pkg = (
  id: string,
  dependsOn: string[] = [],
  acceptance = ['AC-F001-01'],
  tests = ['T-001'],
): CanonicalPackage => ({
  id,
  dependsOn,
  acceptance,
  tests,
});
// The WS-C-07 bindings a request and its intent carry (fixture values, no real digest or plan).
const bindings = { previewDigest: 'digest-1', budgetPolicyId: 'budget-1', planReference: 'plan-1' } as const;
const request: DispatchRequest = {
  operationId: 'op-1',
  packageKey: 'WP-044',
  provider: 'provider-a',
  baseSha: live,
  ...bindings,
};
const receipt = { subject: 'owner-subject-1', expiresAt: '2026-12-14T12:00:00Z', consumed: false } as const;
const intent: OwnerIntent = { ...request, ...receipt };
// Fixture amounts in no unit: the engine only compares them; no budget value or unit is decided here (D-WS-53, G-139).
const policy: BudgetPolicy = { id: 'budget-1', approved: true, providers: ['provider-a'], perRunCap: 1, remaining: 3 };
const gatesPassed = REQUIRED_GATES.map((id) => ({ id, passed: true }));
const without = (evidence: DispatchEvidence, ...keys: (keyof DispatchEvidence)[]): DispatchEvidence =>
  Object.fromEntries(
    Object.entries(evidence).filter(([key]) => !keys.includes(key as keyof DispatchEvidence)),
  ) as DispatchEvidence;

/** Every input present and passing: the positive control each negative case changes one thing in. */
function complete(): DispatchEvidence {
  return {
    liveMain: { value: live, sources: ['fixture:ws-20-snapshot'] },
    revision: live,
    packages: {
      value: new Map([
        ['WP-042', pkg('WP-042')],
        ['WP-044', pkg('WP-044', ['WP-042', 'WP-041'], ['AC-F045-01', 'UIAC-SCR023-01'], ['T-131', 'T-132'])],
        ['WP-099', pkg('WP-099')],
        ['WS-12', pkg('WS-12', [], ['WS-AC-12'], ['WS-T-12'])],
        ['WS-21', pkg('WS-21', ['WS-12'], ['WS-AC-21'], ['WS-T-21'])],
        ['WS-22', pkg('WS-22', ['WS-21'], ['WS-AC-22'], ['WS-T-22'])],
      ]),
      sources: ['fixture:manifest'],
    },
    mapping: { value: new Map([['PT-046', 'WP-044']]), sources: ['fixture:mapping'] },
    productScope: { value: new Set(['WP-042', 'WP-044']), sources: ['fixture:scope'] },
    workspaceAuthorization: { value: new Set(['WS-21']), sources: ['fixture:ws-authorization'] },
    blockers: {
      value: new Map([
        ['WP-044', []],
        ['WP-099', []],
        ['WS-21', []],
        ['WS-22', []],
      ]),
      sources: ['fixture:blockers'],
    },
    ledger: {
      value: new Map([
        ['WP-041', { status: 'Done', verified: true }],
        ['WP-042', { status: 'Done', verified: true }],
        ['WP-044', { status: 'Not started', verified: null }],
        ['WS-12', { status: 'Done', verified: true }],
        ['WS-21', { status: 'Partially done', verified: null }],
      ]),
      sources: ['fixture:ledger'],
    },
    registry: {
      value: {
        acceptance: new Set(['AC-F045-01', 'UIAC-SCR023-01', 'WS-AC-21', 'WS-AC-22']),
        tests: new Set(['T-131', 'T-132', 'WS-T-21', 'WS-T-22']),
      },
      sources: ['fixture:registry'],
    },
    ownerSubject: { value: 'owner-subject-1', sources: ['fixture:owner-binding'] },
    intents: {
      value: [{ ...intent }, { ...intent, operationId: 'op-2', packageKey: 'WS-21' }],
      sources: ['fixture:intents'],
    },
    providers: { value: new Set(['provider-a', 'provider-b', 'provider-c']), sources: ['fixture:providers'] },
    entitlements: {
      value: new Map([
        ['provider-a', 'verified'],
        ['provider-b', 'unverified'],
        ['provider-c', 'disabled'],
      ]),
      sources: ['fixture:entitlements'],
    },
    budget: { value: { ...policy }, sources: ['fixture:budget'] },
    lock: { value: null, sources: ['fixture:lock'] },
    approvals: { value: gatesPassed, sources: ['fixture:gates'] },
    asOf: '2026-12-14T10:00:00Z',
  };
}
const brief = (reasons: readonly Reason[]) =>
  reasons.map(({ check, state, code, id }) => [check, state, code, ...(id === undefined ? [] : [id])].join(' '));
const deny = (evidence: DispatchEvidence, req: DispatchRequest = request) => {
  const result = evaluateDispatch(req, evidence);
  expect(result.decision).toBe('deny');
  return brief(result.reasons);
};
const state = (evidence: DispatchEvidence, check: CheckId, req: DispatchRequest = request) =>
  evaluateDispatch(req, evidence).checks.find((entry) => entry.check === check)?.state;

describe('WS-21 execution-readiness and authorization engine', () => {
  it('WS-T-21 allows only when every check is a verified pass, deterministically, with no side effect', () => {
    const evidence = complete();
    const result = evaluateDispatch(request, evidence);
    expect(result).toEqual({
      decision: 'allow',
      reasons: [],
      checks: CHECKS.map((check) => ({ check, state: 'pass', sources: expect.any(Array) })),
    });
    // Every verified pass names its sources (the request check has nothing to cite).
    for (const check of result.checks) if (check.check !== 'request') expect(check.sources.length).toBeGreaterThan(0);
    expect(evaluateDispatch(request, evidence)).toEqual(result);
    // The Workspace package path: separately authorized, its dependency Done with a reference.
    expect(evaluateDispatch({ ...request, operationId: 'op-2', packageKey: 'WS-21' }, evidence).decision).toBe('allow');
    // The evidence is not changed (no lock taken, no intent consumed, no budget reserved).
    expect(evidence).toEqual(complete());
    // Pure: two imports (the WS-18 mapping path, the WS-19 ledger statuses), no network, process, file, clock or randomness.
    const source = readFileSync(MODULE, 'utf8');
    expect([...source.matchAll(/^import .* from '([^']+)';$/gm)].map((match) => match[1])).toEqual([
      './mapping.mjs',
      './progress.mjs',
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
      'dispatch(',
    ]) {
      expect(source).not.toContain(token);
    }
  });

  it('WS-T-21-01 checks live main against the request base and the evidence revision before dispatch', () => {
    const evidence = complete();
    // A request on an old base: stale, and the owner's intent (given for live main) no longer matches it.
    expect(deny(evidence, { ...request, baseSha: stale })).toEqual([
      'revision fail stale_revision',
      'owner-intent fail owner_intent_mismatch',
      'owner-identity unknown not_evaluated',
    ]);
    expect(deny({ ...evidence, revision: stale })).toEqual(['revision fail stale_source']);
    expect(deny({ ...evidence, liveMain: { value: stale, sources: ['fixture:ws-20-snapshot'] } })).toEqual([
      'revision fail stale_revision',
      'revision fail stale_source',
    ]);
    const noLive = without(evidence, 'liveMain');
    expect(deny(noLive)).toEqual(['revision unknown live_main_unknown']);
    expect(deny({ ...evidence, liveMain: { value: 'main', sources: [] } })).toEqual([
      'revision unknown live_main_unknown',
    ]);
    const noRevision = without(evidence, 'revision');
    expect(deny(noRevision)).toEqual(['revision unknown evidence_revision_unknown']);
    expect(state(evidence, 'revision')).toBe('pass');
  });

  it('WS-T-21-02 denies research items, non-canonical keys, unknown packages and unapproved scope', () => {
    const evidence = complete();
    const notEvaluated = ['status', 'authorization', 'blockers', 'dependencies', 'acceptance'].map(
      (check) => `${check} unknown not_evaluated`,
    );
    for (const key of ['PF-001', 'PT-001', 'PA-005', 'PO-010', 'ED-01', 'PRK-03']) {
      const result = evaluateDispatch({ ...request, packageKey: key }, evidence);
      expect(result.decision).toBe('deny');
      expect(brief(result.reasons).slice(0, 6)).toEqual([`package fail research_item ${key}`, ...notEvaluated]);
    }
    // A research task with an owner-approved mapping points at its package; the task itself still never runs.
    expect(evaluateDispatch({ ...request, packageKey: 'PT-046' }, evidence).reasons[0]).toEqual({
      check: 'package',
      state: 'fail',
      code: 'research_item',
      id: 'PT-046',
      mappedPackage: 'WP-044',
      sources: ['fixture:mapping'],
    });
    for (const key of ['PM-01', 'DP-06', 'CAT-001', 'F-045', 'wp-044', 'WP-44']) {
      expect(evaluateDispatch({ ...request, packageKey: key }, evidence).reasons[0]).toMatchObject({
        code: 'not_canonical',
        id: key,
      });
    }
    expect(deny(evidence, { ...request, packageKey: 'WP-100' }).slice(0, 1)).toEqual([
      'package fail unknown_package WP-100',
    ]);
    // A catalogue entry filed under another id is not that package.
    const misfiled = { ...evidence, packages: { value: new Map([['WP-044', pkg('WP-045')]]), sources: ['m'] } };
    expect(deny(misfiled).slice(0, 2)).toEqual(['package fail unknown_package WP-044', 'status unknown not_evaluated']);
    const noCatalogue = without(evidence, 'packages');
    expect(deny(noCatalogue)[0]).toBe('package unknown catalogue_unknown WP-044');
    // A product package outside the approved scope; a Workspace package without its separate authorization.
    expect(deny(evidence, { ...request, packageKey: 'WP-099' })).toContain('authorization fail out_of_scope WP-099');
    expect(deny(evidence, { ...request, packageKey: 'WS-22' })).toContain('authorization fail not_authorized WS-22');
    const noWorkspace = without(evidence, 'workspaceAuthorization');
    expect(deny(noWorkspace, { ...request, operationId: 'op-2', packageKey: 'WS-21' })).toEqual([
      'authorization unknown authorization_unknown WS-21',
    ]);
  });

  it('WS-T-21-03 revalidates blockers, every dependency and the acceptance and test references', () => {
    const evidence = complete();
    const ledger = (entries: [string, { status: string; verified: boolean | null }][]) => ({
      ...evidence,
      ledger: {
        value: new Map([['WP-044', { status: 'In progress', verified: null }], ...entries]),
        sources: ['fixture:ledger'],
      },
    });
    expect(
      deny(
        ledger([
          ['WP-041', { status: 'Partially done', verified: null }],
          ['WP-042', { status: 'Done', verified: false }],
        ]),
      ),
    ).toEqual(['dependencies fail dependency_unmet WP-041', 'dependencies unknown dependency_unverified WP-042']);
    expect(deny(ledger([['WP-042', { status: 'Done', verified: true }]]))).toEqual([
      'dependencies unknown dependency_unknown WP-041',
    ]);
    expect(
      deny(
        ledger([
          ['WP-041', { status: 'Unknown', verified: null }],
          ['WP-042', { status: 'Done', verified: true }],
        ]),
      ),
    ).toEqual(['dependencies unknown dependency_unknown WP-041']);
    const noLedger = without(evidence, 'ledger');
    expect(deny(noLedger)).toEqual(['status unknown status_unknown WP-044', 'dependencies unknown ledger_unknown']);
    // A package whose own ledger row is Done is not run again.
    expect(deny(ledger([['WP-044', { status: 'Done', verified: true }]]))).toContain('status fail already_done WP-044');
    // A package its own ledger states Blocked does not run; a status outside the ledger vocabulary is unknown.
    const own = (status: string) => ({
      ...evidence,
      ledger: {
        value: new Map([...(evidence.ledger?.value ?? []), ['WP-044', { status, verified: null }]]),
        sources: ['l'],
      },
    });
    expect(deny(own('Blocked'))).toEqual(['status fail status_blocked WP-044']);
    expect(deny(own('Unknown'))).toEqual(['status unknown status_unknown WP-044']);
    expect(deny(own('Ready'))).toEqual(['status unknown status_unknown WP-044']);
    for (const status of ['Not started', 'In progress', 'Partially done'])
      expect(state(own(status), 'status')).toBe('pass');
    expect(
      deny({ ...evidence, blockers: { value: new Map([['WP-044', ['OD-5', 'OA-01', 'OD-5']]]), sources: ['b'] } }),
    ).toEqual(['blockers fail blocked OA-01', 'blockers fail blocked OD-5']);
    expect(deny({ ...evidence, blockers: { value: new Map(), sources: ['b'] } })).toEqual([
      'blockers unknown blockers_unknown WP-044',
    ]);
    const packages = (entry: CanonicalPackage) => ({
      ...evidence,
      packages: { value: new Map([['WP-044', entry]]), sources: ['fixture:manifest'] },
    });
    expect(deny(packages(pkg('WP-044', [], [], [])))).toEqual([
      'acceptance fail acceptance_missing WP-044',
      'acceptance fail tests_missing WP-044',
    ]);
    expect(deny(packages(pkg('WP-044', [], ['AC-F045-01', 'AC-F999-01'], ['T-999', 'T-131'])))).toEqual([
      'acceptance fail acceptance_unresolved AC-F999-01',
      'acceptance fail test_unresolved T-999',
    ]);
    const noRegistry = without(evidence, 'registry');
    expect(deny(noRegistry)).toEqual(['acceptance unknown registry_unknown']);
  });

  it('WS-T-21-04 checks the owner identity and the provider entitlement', () => {
    const evidence = complete();
    const noOwner = without(evidence, 'ownerSubject');
    expect(deny(noOwner)).toEqual(['owner-identity unknown owner_unknown']);
    expect(deny({ ...evidence, ownerSubject: { value: 'someone-else', sources: ['fixture:owner-binding'] } })).toEqual([
      'owner-identity fail owner_mismatch',
    ]);
    const noEntitlement = without(evidence, 'entitlements');
    expect(deny(noEntitlement)).toEqual(['entitlement unknown entitlement_unknown provider-a']);
    const cases: [string, string][] = [
      ['provider-b', 'entitlement fail entitlement_unverified provider-b'],
      ['provider-c', 'entitlement fail entitlement_unverified provider-c'],
    ];
    const asProvider = (provider: string): DispatchEvidence => ({
      ...evidence,
      intents: { value: [{ ...intent, provider }], sources: ['i'] },
      budget: { value: { ...policy, providers: [provider] }, sources: ['b'] },
    });
    for (const [provider, code] of cases) {
      expect(deny(asProvider(provider), { ...request, provider })).toEqual([code]);
    }
    // Provider configured (spec Execution-ready contract): not configured fails, no configuration source is unknown.
    expect(deny(asProvider('provider-d'), { ...request, provider: 'provider-d' })).toEqual([
      'entitlement fail provider_not_configured provider-d',
      'entitlement unknown entitlement_unknown provider-d',
    ]);
    expect(deny(without(evidence, 'providers'))).toEqual(['entitlement unknown provider_unknown provider-a']);
    // An empty provider is refused by the request check, and its entitlement reasons name no id.
    const empty = evaluateDispatch({ ...request, provider: '' }, evidence).reasons.filter(
      ({ check }) => check === 'entitlement',
    );
    expect(empty.map(({ code }) => code)).toEqual(['provider_unknown', 'entitlement_unknown']);
    for (const reason of empty) expect(reason).not.toHaveProperty('id');
  });

  it('WS-T-21-05 verifies the budget policy and the single active-package lock', () => {
    const evidence = complete();
    const budget = (value: Partial<BudgetPolicy>) => ({
      ...evidence,
      budget: { value: { ...policy, ...value }, sources: ['fixture:budget'] },
    });
    expect(deny(budget({ approved: false }))).toEqual(['budget fail budget_required']);
    expect(deny(budget({ providers: ['provider-b'] }))).toEqual(['budget fail budget_required']);
    expect(deny(budget({ remaining: 0.5 }))).toEqual(['budget fail budget_exhausted']);
    // Exactly one run's cap left is enough.
    expect(state(budget({ remaining: 1, perRunCap: 1 }), 'budget')).toBe('pass');
    // A policy without an expiry does not expire, so it needs no evidence time.
    expect(state(without(evidence, 'asOf'), 'budget')).toBe('pass');
    // The policy is the one the request (and its intent) names (WS-C-07 approved budget policy).
    expect(deny(budget({ id: 'budget-2' }))).toEqual(['budget fail budget_mismatch']);
    const unnamed: BudgetPolicy = { approved: true, providers: ['provider-a'], perRunCap: 1, remaining: 3 };
    expect(deny({ ...evidence, budget: { value: unnamed, sources: ['b'] } })).toEqual([
      'budget unknown budget_unbound',
    ]);
    expect(deny(budget({ expiresAt: '2026-12-14T09:00:00Z' }))).toEqual(['budget fail budget_expired']);
    expect(state(budget({ expiresAt: '2026-12-15T00:00:00Z' }), 'budget')).toBe('pass');
    expect(deny(without(budget({ expiresAt: '2026-12-15T00:00:00Z' }), 'asOf'))).toEqual([
      'owner-intent unknown owner_intent_unverified expiresAt',
      'budget unknown budget_unknown',
    ]);
    for (const bad of [{ perRunCap: 0 }, { remaining: -1 }, { expiresAt: 'soon' }]) {
      expect(deny(budget(bad))).toEqual(['budget unknown budget_unknown']);
    }
    for (const bad of [{ perRunCap: Number.NaN }, { remaining: Number.POSITIVE_INFINITY }]) {
      expect(deny(budget(bad))).toEqual(['budget unknown invalid_evidence budget']);
    }
    const noBudget = without(evidence, 'budget');
    expect(deny(noBudget)).toEqual(['budget unknown budget_unknown']);
    expect(deny({ ...evidence, lock: { value: 'WS-20', sources: ['fixture:lock'] } })).toEqual([
      'lock fail locked WS-20',
    ]);
    // Already running: the lock is held by the very package asked for.
    expect(deny({ ...evidence, lock: { value: 'WP-044', sources: ['fixture:lock'] } })).toEqual([
      'lock fail locked WP-044',
    ]);
    const noLock = without(evidence, 'lock');
    expect(deny(noLock)).toEqual(['lock unknown lock_unknown']);
    expect(deny({ ...evidence, lock: { value: ' ', sources: [] } })).toEqual(['lock unknown lock_unknown']);
  });

  it('WS-T-21-06 fails closed on an unknown in each input, reporting every reason in a fixed order', () => {
    const evidence = complete();
    const inputs: [keyof DispatchEvidence, string][] = [
      ['liveMain', 'revision unknown live_main_unknown'],
      ['revision', 'revision unknown evidence_revision_unknown'],
      ['packages', 'package unknown catalogue_unknown WP-044'],
      ['productScope', 'authorization unknown authorization_unknown WP-044'],
      ['blockers', 'blockers unknown blockers_unknown WP-044'],
      ['ledger', 'status unknown status_unknown WP-044'],
      ['ledger', 'dependencies unknown ledger_unknown'],
      ['registry', 'acceptance unknown registry_unknown'],
      ['intents', 'owner-intent unknown owner_intent_unknown'],
      ['ownerSubject', 'owner-identity unknown owner_unknown'],
      ['providers', 'entitlement unknown provider_unknown provider-a'],
      ['entitlements', 'entitlement unknown entitlement_unknown provider-a'],
      ['budget', 'budget unknown budget_unknown'],
      ['lock', 'lock unknown lock_unknown'],
      ['approvals', 'approvals unknown approvals_unknown'],
    ];
    for (const [input, reason] of inputs) {
      expect(deny(without(evidence, input))).toContain(reason);
    }
    // A required gate that has not passed (ADR-023 and the security review, G-116) is a failure, not an unknown.
    const gates = (value: { id: string; passed: boolean }[]) => ({ ...evidence, approvals: { value, sources: ['g'] } });
    expect(
      deny(
        gates([
          { id: 'WS-AC-00-03', passed: false },
          { id: 'WS-AC-00-04', passed: true },
        ]),
      ),
    ).toEqual(['approvals fail approval_required WS-AC-00-03']);
    // A required gate the evidence does not list is unknown; an empty list never passes.
    expect(deny(gates([{ id: 'WS-AC-00-03', passed: true }]))).toEqual([
      'approvals unknown approval_unknown WS-AC-00-04',
    ]);
    expect(deny(gates([]))).toEqual([
      'approvals unknown approval_unknown WS-AC-00-03',
      'approvals unknown approval_unknown WS-AC-00-04',
    ]);
    expect(deny(gates([...gatesPassed, { id: 'G-999', passed: false }]))).toEqual([
      'approvals fail approval_required G-999',
    ]);
    // No evidence at all: every reason, in check order, nothing allowed.
    const nothing = evaluateDispatch(request, {});
    expect(brief(nothing.reasons)).toEqual([
      'revision unknown live_main_unknown',
      'revision unknown evidence_revision_unknown',
      'package unknown catalogue_unknown WP-044',
      'status unknown not_evaluated',
      'authorization unknown not_evaluated',
      'blockers unknown not_evaluated',
      'dependencies unknown not_evaluated',
      'acceptance unknown not_evaluated',
      'owner-intent unknown owner_intent_unknown',
      'owner-identity unknown owner_unknown',
      'entitlement unknown provider_unknown provider-a',
      'entitlement unknown entitlement_unknown provider-a',
      'budget unknown budget_unknown',
      'lock unknown lock_unknown',
      'approvals unknown approvals_unknown',
    ]);
    expect(nothing.checks.map(({ state: value }) => value)).toEqual(['pass', ...CHECKS.slice(1).map(() => 'unknown')]);
    // Several failures at once are all reported, ordered by check and then id, whatever the input order.
    const many: DispatchEvidence = {
      ...evidence,
      ledger: {
        value: new Map([
          ['WP-042', { status: 'Blocked', verified: null }],
          ['WP-044', { status: 'Not started', verified: null }],
          ['WP-041', { status: 'In progress', verified: null }],
        ]),
        sources: ['l'],
      },
      blockers: { value: new Map([['WP-044', ['OD-5', 'OA-01']]]), sources: ['b'] },
      lock: { value: 'WS-23', sources: ['k'] },
      entitlements: { value: new Map([['provider-a', 'disabled']]), sources: ['e'] },
    };
    const expected = [
      'revision fail stale_revision',
      'blockers fail blocked OA-01',
      'blockers fail blocked OD-5',
      'dependencies fail dependency_unmet WP-041',
      'dependencies fail dependency_unmet WP-042',
      'owner-intent fail owner_intent_mismatch',
      'owner-identity unknown not_evaluated',
      'entitlement fail entitlement_unverified provider-a',
      'lock fail locked WS-23',
    ];
    expect(deny(many, { ...request, baseSha: stale })).toEqual(expected);
    expect(deny(many, { ...request, baseSha: stale })).toEqual(expected);
    // A malformed request is refused, and the rest of the evaluation still reports its own reasons.
    expect(deny(evidence, { operationId: '', packageKey: 'WP-044', provider: 'provider-a', baseSha: 'HEAD' })).toEqual([
      'request fail invalid_request',
      'revision fail stale_revision',
      'owner-intent fail owner_intent_missing',
      'owner-identity unknown not_evaluated',
      'budget unknown budget_unbound',
    ]);
    expect(deny(evidence, null as unknown as DispatchRequest)[0]).toBe('request fail invalid_request');
  });

  it('WS-T-OPS-02 denies a stale or unapproved item despite a client Ready and requires owner intent', () => {
    const evidence = complete();
    // A client-side readiness claim is not an input: extra fields change nothing.
    const claimed = { ...request, ready: true, lane: 'ready', readiness: { state: 'ready', reasons: [] } };
    expect(evaluateDispatch(claimed, evidence)).toEqual(evaluateDispatch(request, evidence));
    const staleClaim = { ...claimed, baseSha: stale };
    expect(deny(evidence, staleClaim)).toContain('revision fail stale_revision');
    // A record a client shows as Ready (WS-12 readiness filled by caller evidence) is still a research item.
    const item = {
      key: 'proposal:PF-099',
      sourceId: 'PF-099',
      kind: 'proposal',
      title: 'Fixture proposal',
      relationships: [],
    } as unknown as SourceSnapshot['items'][number];
    const client = workspaceReadiness(item, {
      authorization: true,
      decisionsResolved: true,
      completionMapped: true,
      stopConditionsCleared: true,
    });
    expect(client.state).toBe('ready');
    expect(deny(evidence, { ...claimed, packageKey: item.sourceId })[0]).toBe('package fail research_item PF-099');
    expect(deny(evidence, { ...claimed, packageKey: 'WP-099' })).toContain('authorization fail out_of_scope WP-099');
    // Owner intent is required: none for this operation, or one given for another package, denies.
    expect(deny(evidence, { ...claimed, operationId: 'op-9' })).toEqual([
      'owner-intent fail owner_intent_missing',
      'owner-identity unknown not_evaluated',
    ]);
    expect(deny(evidence, { ...claimed, operationId: 'op-2' })).toEqual([
      'owner-intent fail owner_intent_mismatch',
      'owner-identity unknown not_evaluated',
    ]);
    expect(deny({ ...evidence, intents: { value: [], sources: ['i'] } })).toEqual([
      'owner-intent fail owner_intent_missing',
      'owner-identity unknown not_evaluated',
    ]);
  });
  it('WS-T-OPS-02 binds the intent to the WS-C-07 inputs: preview digest, budget policy, plan reference, expiry, single use', () => {
    const evidence = complete();
    const withIntent = (value: { [K in keyof OwnerIntent]?: OwnerIntent[K] | undefined }): DispatchEvidence => ({
      ...evidence,
      intents: { value: [{ ...intent, ...value } as OwnerIntent], sources: ['i'] },
    });
    for (const binding of ['previewDigest', 'budgetPolicyId', 'planReference'] as const) {
      // A receipt given for another preview, policy or plan does not start this one.
      expect(deny(withIntent({ [binding]: 'other' }))).toEqual([`owner-intent fail owner_intent_mismatch ${binding}`]);
      // A binding missing on either side is unknown, never a pass.
      expect(deny(withIntent({ [binding]: undefined }))).toEqual([
        `owner-intent unknown owner_intent_unbound ${binding}`,
      ]);
      const asked = { ...request, [binding]: undefined };
      expect(deny(evidence, asked)).toContain(`owner-intent unknown owner_intent_unbound ${binding}`);
    }
    // Single use: a consumed receipt fails; one that does not state it is unknown.
    expect(deny(withIntent({ consumed: true }))).toEqual(['owner-intent fail owner_intent_consumed']);
    expect(deny(withIntent({ consumed: undefined }))).toEqual([
      'owner-intent unknown owner_intent_unverified consumed',
    ]);
    // Expiry: at or after `expiresAt` fails; no expiry, an unreadable one or no evidence time is unknown.
    expect(deny(withIntent({ expiresAt: '2026-12-14T10:00:00Z' }))).toEqual(['owner-intent fail owner_intent_expired']);
    for (const expiresAt of [undefined, 'later']) {
      expect(deny(withIntent({ expiresAt }))).toEqual(['owner-intent unknown owner_intent_unverified expiresAt']);
    }
    expect(deny(without(evidence, 'asOf'))).toEqual(['owner-intent unknown owner_intent_unverified expiresAt']);
    // The identity is still checked against a matched receipt whatever its binding state.
    expect(state(withIntent({ consumed: true }), 'owner-identity')).toBe('pass');
  });

  it('WS-T-21-06 fails closed, never open and never by throwing, on malformed evidence', () => {
    const evidence = complete();
    const decide = (value: unknown, req: unknown = request) =>
      evaluateDispatch(req as DispatchRequest, value as DispatchEvidence);
    const put = (field: keyof DispatchEvidence, value: unknown): unknown => ({ ...evidence, [field]: value });
    const catalogue = (entry: unknown) =>
      put('packages', { value: new Map([...(evidence.packages?.value ?? []), ['WP-044', entry]]), sources: ['m'] });
    // (a) a package without its dependency list does not pass its dependencies: the catalogue is invalid.
    const noDeps = { id: 'WP-044', acceptance: ['AC-F045-01'], tests: ['T-131'] };
    expect(brief(decide(catalogue(noDeps)).reasons).slice(0, 2)).toEqual([
      'package unknown invalid_evidence packages',
      'status unknown not_evaluated',
    ]);
    // (b) an approval flag that is not the boolean true; (c) a provider list that is a string, not an array.
    expect(brief(decide(put('budget', { value: { ...policy, approved: 'false' }, sources: ['b'] })).reasons)).toEqual([
      'budget unknown invalid_evidence budget',
    ]);
    const substring = put('budget', { value: { ...policy, providers: 'xprovider-ax' }, sources: ['b'] });
    expect(brief(decide(substring).reasons)).toEqual(['budget unknown invalid_evidence budget']);
    // (d) a blocker entry that is not a list.
    const blockers = put('blockers', { value: new Map([['WP-044', {}]]), sources: ['b'] });
    expect(brief(decide(blockers).reasons)).toEqual(['blockers unknown invalid_evidence blockers']);
    // Wrong collection types: a Set where a list or Map is expected, an array where a Set is expected.
    const wrong: [keyof DispatchEvidence, unknown, string][] = [
      ['packages', { value: new Set(['WP-044']), sources: [] }, 'package unknown invalid_evidence packages'],
      ['productScope', { value: ['WP-044'], sources: [] }, 'authorization unknown invalid_evidence productScope'],
      ['ledger', { value: [['WP-044', {}]], sources: [] }, 'status unknown invalid_evidence ledger'],
      [
        'registry',
        { value: { acceptance: [], tests: [] }, sources: [] },
        'acceptance unknown invalid_evidence registry',
      ],
      ['intents', { value: new Set([intent]), sources: [] }, 'owner-intent unknown invalid_evidence intents'],
      ['providers', { value: ['provider-a'], sources: [] }, 'entitlement unknown invalid_evidence providers'],
      [
        'entitlements',
        { value: { 'provider-a': 'verified' }, sources: [] },
        'entitlement unknown invalid_evidence entitlements',
      ],
      ['approvals', { value: new Set(gatesPassed), sources: [] }, 'approvals unknown invalid_evidence approvals'],
      [
        'approvals',
        { value: [{ id: 'WS-AC-00-03', passed: 'true' }], sources: [] },
        'approvals unknown invalid_evidence approvals',
      ],
      ['lock', { value: 0, sources: [] }, 'lock unknown invalid_evidence lock'],
      ['ownerSubject', { value: 7, sources: [] }, 'owner-identity unknown invalid_evidence ownerSubject'],
      ['liveMain', { value: live, sources: 'fixture' }, 'revision unknown invalid_evidence liveMain'],
      ['liveMain', live, 'revision unknown invalid_evidence liveMain'],
      ['revision', 42, 'revision unknown invalid_evidence revision'],
      ['budget', null, 'budget unknown invalid_evidence budget'],
    ];
    for (const [field, value, reason] of wrong) {
      const result = decide(put(field, value));
      expect(result.decision).toBe('deny');
      expect(brief(result.reasons)).toContain(reason);
    }
    // A malformed ledger entry or intent fields of the wrong type are invalid too.
    const ledger = put('ledger', { value: new Map([['WP-044', { status: 'In progress' }]]), sources: [] });
    expect(brief(decide(ledger).reasons)).toContain('status unknown invalid_evidence ledger');
    const consumed = put('intents', { value: [{ ...intent, consumed: 'no' }], sources: [] });
    expect(brief(decide(consumed).reasons)).toContain('owner-intent unknown invalid_evidence intents');
    expect(brief(decide({ ...evidence, asOf: 1 }).reasons)).toContain('owner-intent unknown invalid_evidence asOf');
    // Null or non-object evidence: every input is malformed, nothing throws, nothing is allowed.
    for (const value of [null, undefined, 'evidence', 3]) {
      const result = decide(value);
      expect(result.decision).toBe('deny');
      expect(result.checks.slice(1).every(({ state: value }) => value === 'unknown')).toBe(true);
      expect(result.reasons.map(({ code }) => code)).toContain('invalid_evidence');
    }
    // Any exception during the evaluation is a typed deny, never a throw and never an allow.
    const throwing = Object.defineProperty({ ...evidence }, 'budget', {
      get() {
        throw new Error('fixture');
      },
    });
    class BrokenMap extends Map<string, readonly string[]> {
      override [Symbol.iterator](): MapIterator<[string, readonly string[]]> {
        throw new Error('fixture');
      }
    }
    for (const value of [throwing, put('blockers', { value: new BrokenMap(), sources: [] })]) {
      expect(() => decide(value)).not.toThrow();
      expect(decide(value)).toEqual({
        decision: 'deny',
        reasons: [{ check: 'request', state: 'unknown', code: 'evaluation_failed', sources: [] }],
        checks: CHECKS.map((check) => ({ check, state: 'unknown', sources: [] })),
      });
    }
  });
});

describe('WS-21 on the full published dataset', () => {
  let published: SourceSnapshot;
  let evidence: DispatchEvidence;
  let revision: string;
  let products: { id: string }[];
  let workspace: { id: string }[];
  beforeAll(() => {
    // Build the published data the same way the dashboard does; the output folder is not committed.
    const out = mkdtempSync(join(tmpdir(), 'ws21-'));
    try {
      execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
      published = JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8')) as SourceSnapshot;
      const plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as {
        readiness: { revision: string };
        progress: {
          ledgers: Record<'app' | 'workspace', { records: { id: string; status: string; verified: boolean | null }[] }>;
          mappedTasks: { id: string; package: string; approval: string }[];
        };
      };
      const read = (path: string) => readFileSync(path, 'utf8');
      products = JSON.parse(read(DISPATCH_SOURCES.productPackages));
      workspace = JSON.parse(read(DISPATCH_SOURCES.workspacePackages)).packages;
      revision = plan.readiness.revision;
      evidence = repositoryDispatchEvidence({
        revision,
        productPackages: products as never,
        workspacePackages: workspace as never,
        scope: JSON.parse(read(DISPATCH_SOURCES.scope)),
        ledgers: { app: plan.progress.ledgers.app.records, workspace: plan.progress.ledgers.workspace.records },
        mappedTasks: plan.progress.mappedTasks,
        registry: registryIds({
          functionalSpecs: read(DISPATCH_SOURCES.functionalSpecs),
          screens: read(DISPATCH_SOURCES.screens),
          productTests: read(DISPATCH_SOURCES.productTests),
          workspaceAcceptance: read(DISPATCH_SOURCES.workspaceAcceptance),
          workspaceTests: read(DISPATCH_SOURCES.workspaceTests),
        }),
      });
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  }, 120_000);

  /** The product packages that pass every repository check, so the only ones passing live fixtures would allow. */
  const ALLOWED = ['WP-022', 'WP-065', 'WP-100', 'WP-101'];
  const ask = (packageKey: string, baseSha: string) =>
    evaluateDispatch({ operationId: `op-${packageKey}`, packageKey, provider: 'provider-a', baseSha }, evidence);

  it('WS-T-21 and WS-T-21-06 allow nothing today: no snapshot, owner, intent, entitlement, budget, lock or gate exists', () => {
    expect(evidence.revision).toBe(revision);
    expect(revision).toMatch(/^[0-9a-f]{40}$/);
    const live = ['live_main_unknown', 'owner_intent_unknown', 'owner_unknown'];
    const unknowns = ['entitlement_unknown', 'budget_unknown', 'lock_unknown', 'approvals_unknown'];
    const ids = [...products.map(({ id }) => id), ...workspace.map(({ id }) => id)];
    expect(ids).toHaveLength(75 + 29);
    for (const id of ids) {
      const result = ask(id, revision);
      expect(result.decision).toBe('deny');
      const codes = result.reasons.map(({ code }) => code);
      expect(codes).toEqual(expect.arrayContaining([...live, ...unknowns]));
      // Workspace packages have no separate authorization source.
      if (id.startsWith('WS-')) expect(codes).toContain('authorization_unknown');
    }
    // Every research record of the plan snapshot is denied as such; other records are not canonical.
    for (const { sourceId, kind } of published.items) {
      const code = ask(sourceId, revision).reasons.find(({ check }) => check === 'package')?.code;
      // The scope gate is an owner decision of the plan, not a research record with a canonical id.
      const research =
        ['proposal', 'task', 'decision', 'early-decision', 'risk'].includes(kind) && sourceId !== 'scope-gate';
      expect(code).toBe(research ? 'research_item' : 'not_canonical');
    }
    expect(ask('PT-046', revision).reasons.find(({ check }) => check === 'package')).toMatchObject({
      code: 'research_item',
      mappedPackage: 'WP-044',
    });
  });

  it('WS-T-21-02 and WS-T-21-03 state the repository checks from repository files, with their paths', () => {
    const checks = (id: string) =>
      Object.fromEntries(ask(id, revision).checks.map(({ check, state: value }) => [check, value])) as Record<
        CheckId,
        CheckState
      >;
    // The approved scope selects every product package; WP-002 waits on the open items the scope manifest lists.
    expect(
      ask('WP-002', revision)
        .reasons.filter(({ check }) => check === 'blockers')
        .map(({ id }) => id),
    ).toEqual([]);
    const repository = ['package', 'status', 'authorization', 'blockers', 'dependencies', 'acceptance'] as const;
    const summary = products.map(({ id }) => ({ id, ...checks(id) }));
    for (const row of summary) {
      expect(row.package).toBe('pass');
      expect(row.authorization).toBe('pass');
    }
    // A package with no acceptance or test id fails closed (32 foundation, release and platform packages today; WP-095 names one test and no acceptance id; WP-065 gained its ids in PR #136; WP-083 gained its ids in PR #139).
    expect(summary.filter((row) => row.acceptance === 'fail')).toHaveLength(32);
    // Every acceptance and test id the product packages name is defined in its register.
    for (const { id } of products) {
      expect(ask(id, revision).reasons.map(({ code }) => code)).not.toContain('acceptance_unresolved');
      expect(ask(id, revision).reasons.map(({ code }) => code)).not.toContain('test_unresolved');
    }
    const clear = summary.filter((row) => repository.every((check) => row[check] === 'pass')).map(({ id }) => id);
    const allowed: string[] = [];
    // Filling every live input with a passing fixture allows exactly the packages whose repository checks all pass.
    for (const { id } of products) {
      const filled: DispatchEvidence = {
        ...evidence,
        liveMain: { value: revision, sources: ['fixture'] },
        ownerSubject: { value: receipt.subject, sources: ['fixture'] },
        intents: {
          value: [{ ...intent, operationId: `op-${id}`, packageKey: id, baseSha: revision }],
          sources: ['fixture'],
        },
        providers: { value: new Set(['provider-a']), sources: ['fixture'] },
        entitlements: { value: new Map([['provider-a', 'verified']]), sources: ['fixture'] },
        budget: { value: { ...policy, remaining: 1 }, sources: ['fixture'] },
        lock: { value: null, sources: ['fixture'] },
        // The required gates (G-116) are not met today; the fixture states them passed explicitly.
        approvals: { value: gatesPassed, sources: ['fixture'] },
        asOf: '2026-12-14T10:00:00Z',
      };
      const result = evaluateDispatch(
        { ...request, operationId: `op-${id}`, packageKey: id, baseSha: revision },
        filled,
      );
      expect(result.decision).toBe(clear.includes(id) ? 'allow' : 'deny');
      if (result.decision === 'allow') allowed.push(id);
    }
    // Recomputed on the tree of this change: WP-041 is Done (G-141 paid) and WP-093 is Done (PR #126), so neither is a package to dispatch; WP-065 is Partially done (G-144) with its blocker cleared, so it is.
    expect(allowed).toEqual(ALLOWED);
    expect(clear).toEqual(ALLOWED);
    expect(ask('WS-21', revision).checks.find(({ check }) => check === 'dependencies')).toMatchObject({
      state: 'fail',
      sources: [DISPATCH_SOURCES.productLedger, DISPATCH_SOURCES.workspaceLedger],
    });
  });
});
