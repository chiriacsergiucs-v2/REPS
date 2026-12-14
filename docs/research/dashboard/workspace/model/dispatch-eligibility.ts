// WS-21 (DP-06): the execution-readiness and authorization engine. A pure function that decides whether one dispatch
// request may proceed, from evidence it is given: it reads no file, calls no provider, opens no network connection,
// holds no secret and starts nothing. Owner decision 2026-12-14 (`goals/workspace-next5.md` › Owner answers): built as a
// pure, fixture-driven engine; a missing input denies ("unknown denies", WS-AC-21-06). Real dispatch stays gated by
// ADR-023 and the security review (G-116); WS-23 owns intent receipts, the lock and dispatch.
//
// Every check ends verified-pass, fail or unknown, with the sources that state it. The decision is `allow` only when
// every check is a verified pass; every failing and unknown reason is reported, in a fixed order (check order, then id).
// The request carries no readiness: a client-side "Ready" (WS-12 / WS-17 board) is never an input (WS-AC-OPS-02), and
// the engine re-evaluates every check itself. Lives next to the repository evidence models it consumes (WS-17
// readiness, WS-18 mapping, WS-19 ledger records) rather than in the browser bundle (`app/src`), because the decision is
// meant for a trusted server-side caller (WS-C-06 preview_execution, WS-C-07 start_execution), never for the client.
// Erasable TypeScript only, so Node can load it without a build step.

import { MAPPING_PATH } from './mapping.mjs';
// The ledger statuses of the WS-19 projection; any other value, including its Unknown, is unknown here.
import { STATUSES } from './progress.mjs';

/** The checks, in report order. */
export const CHECKS = [
  'request',
  'revision',
  'package',
  'status',
  'authorization',
  'blockers',
  'dependencies',
  'acceptance',
  'owner-intent',
  'owner-identity',
  'entitlement',
  'budget',
  'lock',
  'approvals',
] as const;
export type CheckId = (typeof CHECKS)[number];
export type CheckState = 'pass' | 'fail' | 'unknown';

/** Typed reason codes (QG-15). Where one matches, it reuses the WS-C-07 error union name. */
export type ReasonCode =
  | 'invalid_request'
  | 'live_main_unknown'
  | 'evidence_revision_unknown'
  | 'stale_revision'
  | 'stale_source'
  | 'research_item'
  | 'not_canonical'
  | 'catalogue_unknown'
  | 'unknown_package'
  | 'not_evaluated'
  | 'status_unknown'
  | 'already_done'
  | 'authorization_unknown'
  | 'out_of_scope'
  | 'not_authorized'
  | 'blockers_unknown'
  | 'blocked'
  | 'ledger_unknown'
  | 'dependency_unknown'
  | 'dependency_unverified'
  | 'dependency_unmet'
  | 'registry_unknown'
  | 'acceptance_missing'
  | 'tests_missing'
  | 'acceptance_unresolved'
  | 'test_unresolved'
  | 'owner_intent_unknown'
  | 'owner_intent_missing'
  | 'owner_intent_mismatch'
  | 'owner_unknown'
  | 'owner_mismatch'
  | 'entitlement_unknown'
  | 'entitlement_unverified'
  | 'budget_unknown'
  | 'budget_required'
  | 'budget_exhausted'
  | 'budget_expired'
  | 'lock_unknown'
  | 'locked'
  | 'approvals_unknown'
  | 'approval_required';

export type Reason = {
  readonly check: CheckId;
  readonly state: 'fail' | 'unknown';
  readonly code: ReasonCode;
  /** The id the reason is about (a dependency, blocker, acceptance or test id, gate, lock holder). */
  readonly id?: string;
  /** For a research task: the package its owner-approved WS-18 mapping names (the item itself never runs). */
  readonly mappedPackage?: string;
  readonly sources: readonly string[];
};
export type CheckResult = { readonly check: CheckId; readonly state: CheckState; readonly sources: readonly string[] };
export type DispatchDecision = {
  readonly decision: 'allow' | 'deny';
  readonly reasons: readonly Reason[];
  readonly checks: readonly CheckResult[];
};

/** What the owner asks to run (WS-C-07 inputs). No readiness, lane or status field: those are never trusted. */
export type DispatchRequest = {
  readonly operationId: string;
  readonly packageKey: string;
  readonly provider: string;
  readonly baseSha: string;
};

/** A canonical executable package: a product WP or a Workspace WS, as its manifest states it. */
export type CanonicalPackage = {
  readonly id: string;
  readonly dependsOn: readonly string[];
  readonly acceptance: readonly string[];
  readonly tests: readonly string[];
};
/** One ledger record as the WS-19 projection gives it (`ledgerRecords` in `model/progress.mjs`). */
export type LedgerEntry = { readonly status: string; readonly verified: boolean | null };
/** A durable owner intent receipt (WS-23), bound to a verified subject. */
export type OwnerIntent = {
  readonly operationId: string;
  readonly packageKey: string;
  readonly provider: string;
  readonly baseSha: string;
  readonly subject: string;
};
/** An owner-approved budget policy. The engine compares; it holds no amount of its own (D-WS-53, D-WS-65). */
export type BudgetPolicy = {
  readonly approved: boolean;
  readonly providers: readonly string[];
  readonly perRunCap: number;
  readonly remaining: number;
  readonly expiresAt?: string;
};
export type Sourced<T> = { readonly value: T; readonly sources: readonly string[] };

/** Every input is optional: an absent one is unknown, and unknown denies. */
export type DispatchEvidence = {
  /** Live main sha from a verified WS-20 snapshot. */
  readonly liveMain?: Sourced<string>;
  /** The revision the repository evidence below was read at. */
  readonly revision?: string;
  readonly packages?: Sourced<ReadonlyMap<string, CanonicalPackage>>;
  /** Owner-approved WS-18 PT→WP mappings (task → package). */
  readonly mapping?: Sourced<ReadonlyMap<string, string>>;
  /** Product WPs the approved scope selects. */
  readonly productScope?: Sourced<ReadonlySet<string>>;
  /** Workspace WS packages separately authorized to run. */
  readonly workspaceAuthorization?: Sourced<ReadonlySet<string>>;
  /** Open blockers by package; a package not listed is unknown. */
  readonly blockers?: Sourced<ReadonlyMap<string, readonly string[]>>;
  readonly ledger?: Sourced<ReadonlyMap<string, LedgerEntry>>;
  /** Defined acceptance and test ids. */
  readonly registry?: Sourced<{ readonly acceptance: ReadonlySet<string>; readonly tests: ReadonlySet<string> }>;
  /** The verified owner subject bound to this environment (D-WS-58). */
  readonly ownerSubject?: Sourced<string>;
  readonly intents?: Sourced<readonly OwnerIntent[]>;
  readonly entitlements?: Sourced<ReadonlyMap<string, 'verified' | 'unverified' | 'disabled'>>;
  readonly budget?: Sourced<BudgetPolicy>;
  /** The global active-package lock: the holding package, or null when free. */
  readonly lock?: Sourced<string | null>;
  /** Required gates (for example ADR-023 and the security review, G-116). */
  readonly approvals?: Sourced<readonly { readonly id: string; readonly passed: boolean }[]>;
  /** The time the evidence was read at (ISO 8601), for a budget expiry. */
  readonly asOf?: string;
};

const SHA = /^[0-9a-f]{40}$/;
const PRODUCT = /^WP-\d{3}$/;
const WORKSPACE = /^WS-\d{2}$/;
/** Research records of the plan snapshot (FLOW 03: PF/PT/PA/PO/ED/PRK lead to a package or a decision, never run). */
const RESEARCH = /^(?:PF|PT|PA|PO|ED|PRK)-\d+$/;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const sorted = (ids: Iterable<string>) => [...new Set(ids)].sort();

/** Decide one dispatch request. Pure and deterministic: the same inputs give the same result. */
export function evaluateDispatch(request: DispatchRequest, evidence: DispatchEvidence): DispatchDecision {
  const reasons: Reason[] = [];
  const passed = new Map<CheckId, readonly string[]>();
  const fail = (check: CheckId, code: ReasonCode, sources: readonly string[], extra: Partial<Reason> = {}) =>
    reasons.push({ check, state: 'fail', code, ...extra, sources });
  const unknown = (check: CheckId, code: ReasonCode, sources: readonly string[] = [], extra: Partial<Reason> = {}) =>
    reasons.push({ check, state: 'unknown', code, ...extra, sources });
  const pass = (check: CheckId, sources: readonly string[]) => passed.set(check, sources);

  // request: a typed shape; anything else is refused, and the other checks see empty values.
  const field = (key: keyof DispatchRequest) => {
    const value = (request as Partial<Record<keyof DispatchRequest, unknown>> | null)?.[key];
    return text(value) ? value : '';
  };
  const operationId = field('operationId');
  const key = field('packageKey');
  const provider = field('provider');
  const baseSha = field('baseSha');
  if (!operationId || !key || !provider || !SHA.test(baseSha)) fail('request', 'invalid_request', []);
  else pass('request', []);

  // revision (WS-AC-21-01): live main equals the request's base and the evidence's revision.
  const live = evidence.liveMain;
  if (!live || !SHA.test(live.value)) unknown('revision', 'live_main_unknown', live?.sources ?? []);
  if (!evidence.revision || !SHA.test(evidence.revision)) unknown('revision', 'evidence_revision_unknown');
  if (live && SHA.test(live.value)) {
    if (baseSha !== live.value) fail('revision', 'stale_revision', live.sources);
    if (evidence.revision && SHA.test(evidence.revision) && evidence.revision !== live.value) {
      fail('revision', 'stale_source', live.sources);
    }
    if (!reasons.some((reason) => reason.check === 'revision')) pass('revision', live.sources);
  }

  // package (WS-AC-21-02): only a canonical executable package; a research record never runs.
  let entry: CanonicalPackage | undefined;
  if (RESEARCH.test(key)) {
    const mapped = evidence.mapping?.value.get(key);
    fail('package', 'research_item', mapped ? (evidence.mapping?.sources ?? []) : [], {
      id: key,
      ...(mapped ? { mappedPackage: mapped } : {}),
    });
  } else if (!PRODUCT.test(key) && !WORKSPACE.test(key)) {
    fail('package', 'not_canonical', [], key ? { id: key } : {});
  } else if (!evidence.packages) {
    unknown('package', 'catalogue_unknown', [], { id: key });
  } else {
    const found = evidence.packages.value.get(key);
    if (!found || found.id !== key) fail('package', 'unknown_package', evidence.packages.sources, { id: key });
    else {
      entry = found;
      pass('package', evidence.packages.sources);
    }
  }

  if (!entry) {
    // Nothing about a package that is not a resolved canonical package can be verified.
    for (const check of ['status', 'authorization', 'blockers', 'dependencies', 'acceptance'] as const) {
      unknown(check, 'not_evaluated');
    }
  } else {
    // status: a package whose own ledger row is Done is not run again (agent reading: nothing is left to execute).
    const own = evidence.ledger?.value.get(key);
    if (!evidence.ledger || !own || !STATUSES.includes(own.status)) {
      unknown('status', 'status_unknown', own ? (evidence.ledger?.sources ?? []) : [], { id: key });
    } else if (own.status === 'Done') fail('status', 'already_done', evidence.ledger.sources, { id: key });
    else pass('status', evidence.ledger.sources);

    // authorization (WS-AC-21-02): the approved scope for a WP, a separate authorization for a WS.
    const product = PRODUCT.test(key);
    const grant = product ? evidence.productScope : evidence.workspaceAuthorization;
    if (!grant) unknown('authorization', 'authorization_unknown', [], { id: key });
    else if (grant.value.has(key)) pass('authorization', grant.sources);
    else fail('authorization', product ? 'out_of_scope' : 'not_authorized', grant.sources, { id: key });

    // blockers (WS-AC-21-03): every open blocker is listed.
    const open = evidence.blockers?.value.get(key);
    if (!evidence.blockers || !open) unknown('blockers', 'blockers_unknown', [], { id: key });
    else if (open.length) for (const id of sorted(open)) fail('blockers', 'blocked', evidence.blockers.sources, { id });
    else pass('blockers', evidence.blockers.sources);

    // dependencies (WS-AC-21-03): each prerequisite is Done with a verifiable reference in its ledger (WS-19).
    const ledger = evidence.ledger;
    const deps = sorted(entry.dependsOn);
    if (deps.length && !ledger) unknown('dependencies', 'ledger_unknown');
    else {
      for (const id of deps) {
        const record = ledger?.value.get(id);
        const sources = ledger?.sources ?? [];
        if (!record || !STATUSES.includes(record.status)) {
          unknown('dependencies', 'dependency_unknown', record ? sources : [], { id });
        } else if (record.status !== 'Done') fail('dependencies', 'dependency_unmet', sources, { id });
        else if (record.verified !== true) unknown('dependencies', 'dependency_unverified', sources, { id });
      }
      if (!reasons.some((reason) => reason.check === 'dependencies')) {
        pass('dependencies', [...(evidence.packages?.sources ?? []), ...(deps.length ? (ledger?.sources ?? []) : [])]);
      }
    }

    // acceptance (WS-AC-21-03): the package names acceptance and tests, and every id is defined.
    const catalogue = evidence.packages?.sources ?? [];
    if (!entry.acceptance.length) fail('acceptance', 'acceptance_missing', catalogue, { id: key });
    if (!entry.tests.length) fail('acceptance', 'tests_missing', catalogue, { id: key });
    const registry = evidence.registry;
    if (!registry) unknown('acceptance', 'registry_unknown');
    else {
      for (const id of sorted(entry.acceptance)) {
        if (!registry.value.acceptance.has(id)) fail('acceptance', 'acceptance_unresolved', registry.sources, { id });
      }
      for (const id of sorted(entry.tests)) {
        if (!registry.value.tests.has(id)) fail('acceptance', 'test_unresolved', registry.sources, { id });
      }
      if (!reasons.some((reason) => reason.check === 'acceptance'))
        pass('acceptance', [...catalogue, ...registry.sources]);
    }
  }

  // owner-intent (WS-AC-OPS-02): a receipt for this operation that names this package, provider and base.
  let intent: OwnerIntent | undefined;
  if (!evidence.intents) unknown('owner-intent', 'owner_intent_unknown');
  else {
    const own = evidence.intents.value.filter((candidate) => candidate.operationId === operationId);
    const match = own.length === 1 ? own[0] : undefined;
    if (!own.length || !operationId) fail('owner-intent', 'owner_intent_missing', evidence.intents.sources);
    else if (!match || match.packageKey !== key || match.provider !== provider || match.baseSha !== baseSha) {
      fail('owner-intent', 'owner_intent_mismatch', evidence.intents.sources);
    } else {
      intent = match;
      pass('owner-intent', evidence.intents.sources);
    }
  }

  // owner-identity (WS-AC-21-04): the intent's subject is the verified owner bound to this environment.
  const owner = evidence.ownerSubject;
  if (!owner || !text(owner.value)) unknown('owner-identity', 'owner_unknown');
  else if (!intent) unknown('owner-identity', 'not_evaluated', owner.sources);
  else if (intent.subject !== owner.value) fail('owner-identity', 'owner_mismatch', owner.sources);
  else pass('owner-identity', [...owner.sources, ...(evidence.intents?.sources ?? [])]);

  // entitlement (WS-AC-21-04): the provider's entitlement is verified.
  const entitlement = provider ? evidence.entitlements?.value.get(provider) : undefined;
  if (!evidence.entitlements || !entitlement) unknown('entitlement', 'entitlement_unknown', [], { id: provider });
  else if (entitlement === 'verified') pass('entitlement', evidence.entitlements.sources);
  else fail('entitlement', 'entitlement_unverified', evidence.entitlements.sources, { id: provider });

  // budget (WS-AC-21-05): an approved policy covers the provider, has a run's cap left and has not expired.
  const budget = evidence.budget;
  const policy = budget?.value;
  const amounts =
    policy &&
    Number.isFinite(policy.perRunCap) &&
    Number.isFinite(policy.remaining) &&
    policy.perRunCap > 0 &&
    policy.remaining >= 0;
  const expiry = policy?.expiresAt === undefined ? null : Date.parse(policy.expiresAt);
  const now = evidence.asOf === undefined ? Number.NaN : Date.parse(evidence.asOf);
  if (!budget || !policy || !amounts || (expiry !== null && (Number.isNaN(expiry) || Number.isNaN(now)))) {
    unknown('budget', 'budget_unknown', budget?.sources ?? []);
  } else {
    if (!policy.approved || !policy.providers.includes(provider)) fail('budget', 'budget_required', budget.sources);
    if (expiry !== null && expiry <= now) fail('budget', 'budget_expired', budget.sources);
    if (policy.remaining < policy.perRunCap) fail('budget', 'budget_exhausted', budget.sources);
    if (!reasons.some((reason) => reason.check === 'budget')) pass('budget', budget.sources);
  }

  // lock (WS-AC-21-05): the single global active-package lock is free.
  const lock = evidence.lock;
  if (!lock || (lock.value !== null && !text(lock.value))) unknown('lock', 'lock_unknown');
  else if (lock.value !== null) fail('lock', 'locked', lock.sources, { id: lock.value });
  else pass('lock', lock.sources);

  // approvals: every required gate has passed.
  const gates = evidence.approvals;
  if (!gates) unknown('approvals', 'approvals_unknown');
  else {
    const open = sorted(gates.value.filter((gate) => gate.passed !== true).map((gate) => gate.id));
    for (const id of open) fail('approvals', 'approval_required', gates.sources, { id });
    if (!open.length) pass('approvals', gates.sources);
  }

  const order = (check: CheckId) => CHECKS.indexOf(check);
  const ordered = reasons
    .map((reason, index) => ({ reason, index }))
    .sort((a, b) => order(a.reason.check) - order(b.reason.check) || a.index - b.index)
    .map(({ reason }) => reason);
  const checks = CHECKS.map((check): CheckResult => {
    const own = ordered.filter((reason) => reason.check === check);
    const state: CheckState = own.some((reason) => reason.state === 'fail')
      ? 'fail'
      : own.length || !passed.has(check)
        ? 'unknown'
        : 'pass';
    const sources = own.length ? own.flatMap((reason) => reason.sources) : (passed.get(check) ?? []);
    return { check, state, sources: [...new Set(sources)] };
  });
  const allow = ordered.length === 0 && checks.every((check) => check.state === 'pass');
  return { decision: allow ? 'allow' : 'deny', reasons: ordered, checks };
}

/** Repository paths the repository evidence is read from. */
export const DISPATCH_SOURCES = {
  productPackages: 'docs/flow-07/work-packages.json',
  workspacePackages: 'docs/research/dashboard/workspace/work-packages.json',
  scope: 'docs/flow-10/scope-manifest.json',
  productLedger: 'docs/backlog.md',
  workspaceLedger: 'docs/research/dashboard/workspace/backlog.md',
  mapping: MAPPING_PATH,
  functionalSpecs: 'docs/flow-03/functional-specs.md',
  screens: 'docs/flow-05/screens.md',
  productTests: 'docs/flow-06/test-matrix.md',
  workspaceAcceptance: 'docs/research/dashboard/workspace/acceptance-matrix.md',
  workspaceTests: 'docs/research/dashboard/workspace/test-matrix.md',
} as const;

/** The defined acceptance and test ids, read from the texts of their registers. A retired test is not defined. */
export function registryIds(texts: {
  functionalSpecs: string;
  screens: string;
  productTests: string;
  workspaceAcceptance: string;
  workspaceTests: string;
}): { acceptance: Set<string>; tests: Set<string> } {
  const ids = (body: string, pattern: RegExp) => [...body.matchAll(pattern)].map((match) => match[1] ?? '');
  const acceptance = new Set([
    ...ids(texts.functionalSpecs, /^\s*[-*]\s+\**(AC-F\d{3}-\d{2})\**:/gm),
    ...ids(texts.screens, /^\s*[-*]\s+(UIAC-SCR\d{3}-\d{2}):/gm),
    ...ids(texts.workspaceAcceptance, /^\|\s*(WS-AC-[A-Z0-9-]+)\s*\|/gm),
  ]);
  const productTests = [...texts.productTests.matchAll(/^\|\s*(T-\d{3})\s*\|(.*)\|\s*$/gm)]
    .filter((match) => (match[2] ?? '').split('|').at(-1)?.trim() !== 'retired')
    .map((match) => match[1] ?? '');
  const tests = new Set([...productTests, ...ids(texts.workspaceTests, /^\|\s*(WS-T-[A-Z0-9-]+)\s*\|/gm)]);
  return { acceptance, tests };
}

type ManifestPackage = CanonicalPackage & { readonly id: string };
type LedgerRecord = { readonly id: string; readonly status: string; readonly verified: boolean | null };

/**
 * The evidence the repository itself states at `revision`: the package catalogue, the approved product scope and its
 * blocker map, the WS-19 ledger records, the owner-approved WS-18 mappings and the acceptance/test registry. Everything
 * live (main sha, owner, intent, entitlement, budget, lock, gates, Workspace authorization) is left absent: unknown.
 */
export function repositoryDispatchEvidence(input: {
  revision: string;
  productPackages: readonly ManifestPackage[];
  workspacePackages: readonly ManifestPackage[];
  scope: {
    readonly workPackages: { readonly inScope: readonly string[] };
    readonly blockers: Readonly<Record<string, readonly string[]>>;
    readonly unblocked: readonly string[];
  };
  ledgers: { readonly app: readonly LedgerRecord[]; readonly workspace: readonly LedgerRecord[] };
  mappedTasks: readonly { readonly id: string; readonly package?: string; readonly approval?: string }[];
  registry: { acceptance: ReadonlySet<string>; tests: ReadonlySet<string> };
}): DispatchEvidence {
  const S = DISPATCH_SOURCES;
  const pick = ({ id, dependsOn, acceptance, tests }: ManifestPackage): [string, CanonicalPackage] => [
    id,
    { id, dependsOn: [...dependsOn], acceptance: [...acceptance], tests: [...tests] },
  ];
  const blockers = new Map<string, string[]>(input.scope.unblocked.map((id) => [id, []]));
  for (const [blocker, ids] of Object.entries(input.scope.blockers)) {
    for (const id of ids) blockers.set(id, [...(blockers.get(id) ?? []), blocker]);
  }
  const ledger = new Map<string, LedgerEntry>(
    [...input.ledgers.app, ...input.ledgers.workspace].map(({ id, status, verified }) => [id, { status, verified }]),
  );
  const mapping = new Map(
    input.mappedTasks.flatMap(({ id, package: pkg, approval }) =>
      approval === 'owner-approved' && pkg ? [[id, pkg] as const] : [],
    ),
  );
  return {
    revision: input.revision,
    packages: {
      value: new Map([...input.productPackages.map(pick), ...input.workspacePackages.map(pick)]),
      sources: [S.productPackages, S.workspacePackages],
    },
    mapping: { value: mapping, sources: [S.mapping] },
    productScope: { value: new Set(input.scope.workPackages.inScope), sources: [S.scope] },
    blockers: { value: blockers, sources: [S.scope] },
    ledger: { value: ledger, sources: [S.productLedger, S.workspaceLedger] },
    registry: {
      value: input.registry,
      sources: [S.functionalSpecs, S.screens, S.productTests, S.workspaceAcceptance, S.workspaceTests],
    },
  };
}
