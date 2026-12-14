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
const request: DispatchRequest = { operationId: 'op-1', packageKey: 'WP-044', provider: 'provider-a', baseSha: live };
const intent: OwnerIntent = { ...request, subject: 'owner-subject-1' };
// Fixture amounts in no unit: the engine only compares them; no budget value is decided here (D-WS-53).
const policy: BudgetPolicy = { approved: true, providers: ['provider-a'], perRunCap: 1, remaining: 3 };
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
      value: [
        {
          operationId: 'op-1',
          packageKey: 'WP-044',
          provider: 'provider-a',
          baseSha: live,
          subject: 'owner-subject-1',
        },
        { operationId: 'op-2', packageKey: 'WS-21', provider: 'provider-a', baseSha: live, subject: 'owner-subject-1' },
      ],
      sources: ['fixture:intents'],
    },
    entitlements: {
      value: new Map([
        ['provider-a', 'verified'],
        ['provider-b', 'unverified'],
        ['provider-c', 'disabled'],
      ]),
      sources: ['fixture:entitlements'],
    },
    budget: {
      value: { approved: true, providers: ['provider-a'], perRunCap: 1, remaining: 3 },
      sources: ['fixture:budget'],
    },
    lock: { value: null, sources: ['fixture:lock'] },
    approvals: { value: [{ id: 'G-116', passed: true }], sources: ['fixture:gates'] },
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
      ['provider-d', 'entitlement unknown entitlement_unknown provider-d'],
    ];
    for (const [provider, code] of cases) {
      const intents = { value: [{ ...intent, provider }], sources: ['i'] };
      const budget = { value: { ...policy, providers: [provider] }, sources: ['b'] };
      expect(deny({ ...evidence, intents, budget }, { ...request, provider })).toEqual([code]);
    }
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
    expect(deny(budget({ expiresAt: '2026-12-14T09:00:00Z' }))).toEqual(['budget fail budget_expired']);
    expect(state(budget({ expiresAt: '2026-12-15T00:00:00Z' }), 'budget')).toBe('pass');
    expect(deny(without(budget({ expiresAt: '2026-12-15T00:00:00Z' }), 'asOf'))).toEqual([
      'budget unknown budget_unknown',
    ]);
    for (const bad of [{ perRunCap: 0 }, { remaining: -1 }, { perRunCap: Number.NaN }, { expiresAt: 'soon' }]) {
      expect(deny(budget(bad))).toEqual(['budget unknown budget_unknown']);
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
      ['entitlements', 'entitlement unknown entitlement_unknown provider-a'],
      ['budget', 'budget unknown budget_unknown'],
      ['lock', 'lock unknown lock_unknown'],
      ['approvals', 'approvals unknown approvals_unknown'],
    ];
    for (const [input, reason] of inputs) {
      expect(deny(without(evidence, input))).toContain(reason);
    }
    // A required gate that has not passed (ADR-023 and the security review, G-116) is a failure, not an unknown.
    expect(deny({ ...evidence, approvals: { value: [{ id: 'G-116', passed: false }], sources: ['g'] } })).toEqual([
      'approvals fail approval_required G-116',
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

  const ask = (packageKey: string, baseSha: string) =>
    evaluateDispatch({ operationId: `op-${packageKey}`, packageKey, provider: 'provider-a', baseSha }, evidence);

  it('WS-T-21 and WS-T-21-06 allow nothing today: no snapshot, owner, intent, entitlement, budget, lock or gate exists', () => {
    expect(evidence.revision).toBe(revision);
    expect(revision).toMatch(/^[0-9a-f]{40}$/);
    const live = ['live_main_unknown', 'owner_intent_unknown', 'owner_unknown'];
    const unknowns = ['entitlement_unknown', 'budget_unknown', 'lock_unknown', 'approvals_unknown'];
    const ids = [...products.map(({ id }) => id), ...workspace.map(({ id }) => id)];
    expect(ids).toHaveLength(66 + 29);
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
    // The approved scope selects every product package; WP-001 waits on the owner decisions the scope manifest lists.
    expect(
      ask('WP-001', revision)
        .reasons.filter(({ check }) => check === 'blockers')
        .map(({ id }) => id),
    ).toEqual(['OD-1', 'OD-2', 'OD-3', 'OD-4', 'OD-5']);
    const repository = ['package', 'status', 'authorization', 'blockers', 'dependencies', 'acceptance'] as const;
    const summary = products.map(({ id }) => ({ id, ...checks(id) }));
    for (const row of summary) {
      expect(row.package).toBe('pass');
      expect(row.authorization).toBe('pass');
    }
    // A package with no acceptance or test id fails closed (33 foundation and release packages today).
    expect(summary.filter((row) => row.acceptance === 'fail')).toHaveLength(33);
    // Every acceptance and test id the product packages name is defined in its register.
    for (const { id } of products) {
      expect(ask(id, revision).reasons.map(({ code }) => code)).not.toContain('acceptance_unresolved');
      expect(ask(id, revision).reasons.map(({ code }) => code)).not.toContain('test_unresolved');
    }
    const clear = summary.filter((row) => repository.every((check) => row[check] === 'pass')).map(({ id }) => id);
    // Filling every live input with a passing fixture allows exactly the packages whose repository checks all pass.
    for (const { id } of products) {
      const filled: DispatchEvidence = {
        ...evidence,
        liveMain: { value: revision, sources: ['fixture'] },
        ownerSubject: { value: 'owner', sources: ['fixture'] },
        intents: {
          value: [
            { operationId: `op-${id}`, packageKey: id, provider: 'provider-a', baseSha: revision, subject: 'owner' },
          ],
          sources: ['fixture'],
        },
        entitlements: { value: new Map([['provider-a', 'verified']]), sources: ['fixture'] },
        budget: {
          value: { approved: true, providers: ['provider-a'], perRunCap: 1, remaining: 1 },
          sources: ['fixture'],
        },
        lock: { value: null, sources: ['fixture'] },
        approvals: { value: [], sources: ['fixture'] },
      };
      const result = evaluateDispatch(
        { operationId: `op-${id}`, packageKey: id, provider: 'provider-a', baseSha: revision },
        filled,
      );
      expect(result.decision).toBe(clear.includes(id) ? 'allow' : 'deny');
    }
    expect(ask('WS-21', revision).checks.find(({ check }) => check === 'dependencies')).toMatchObject({
      state: 'fail',
      sources: [DISPATCH_SOURCES.productLedger, DISPATCH_SOURCES.workspaceLedger],
    });
    expect(clear.length).toBeGreaterThan(0);
    expect(clear.length).toBeLessThan(products.length);
  });
});
