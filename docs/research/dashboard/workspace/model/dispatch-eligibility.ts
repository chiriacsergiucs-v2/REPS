// WS-21 (DP-06): the execution-readiness and authorization engine. A pure function that decides whether one dispatch
// request may proceed, from evidence it is given: it reads no file, calls no provider, opens no network connection,
// holds no secret and starts nothing. Owner decision 2026-12-14 (`goals/workspace-next5.md` › Owner answers): built as a
// pure, fixture-driven engine; a missing input denies ("unknown denies", WS-AC-21-06). Real dispatch stays gated by
// ADR-023 and the security review (G-116); WS-23 owns intent receipts, the lock and dispatch.
//
// Every check ends verified-pass, fail or unknown, with the sources that state it. The decision is `allow` only when
// every check is a verified pass; every failing and unknown reason is reported, grouped in `CHECKS` order and, within a
// check, in the order that check evaluates (the ids of one kind sorted). A malformed input is unknown, never a throw.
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

/**
 * The gates every dispatch needs, by their acceptance ids (G-116): WS-AC-00-03, ADR-023 approved by the required human
 * authority, and WS-AC-00-04, the independent security review recorded. A required gate the evidence does not list is
 * unknown; an empty list is never a pass.
 */
export const REQUIRED_GATES = ['WS-AC-00-03', 'WS-AC-00-04'] as const;

/** Ledger statuses a package may be run from; Done and Blocked fail, any other value is unknown. */
const RUNNABLE = ['Not started', 'In progress', 'Partially done'];

/** Typed reason codes (QG-15). Where one matches, it reuses the WS-C-07 error union name. */
export type ReasonCode =
  | 'evaluation_failed'
  | 'invalid_evidence'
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
  | 'status_blocked'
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
  | 'owner_intent_unbound'
  | 'owner_intent_unverified'
  | 'owner_intent_expired'
  | 'owner_intent_consumed'
  | 'owner_unknown'
  | 'owner_mismatch'
  | 'provider_unknown'
  | 'provider_not_configured'
  | 'entitlement_unknown'
  | 'entitlement_unverified'
  | 'budget_unknown'
  | 'budget_required'
  | 'budget_exhausted'
  | 'budget_expired'
  | 'budget_unbound'
  | 'budget_mismatch'
  | 'lock_unknown'
  | 'locked'
  | 'approvals_unknown'
  | 'approval_unknown'
  | 'approval_required';

export type Reason = {
  readonly check: CheckId;
  readonly state: 'fail' | 'unknown';
  readonly code: ReasonCode;
  /**
   * The id the reason is about (a dependency, blocker, acceptance or test id, gate, lock holder); for
   * `invalid_evidence` the evidence field that is malformed; for an intent binding the request field.
   */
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

/** The WS-C-07 bindings an owner intent receipt must carry and match (an absent one is unknown). */
const BINDINGS = ['previewDigest', 'budgetPolicyId', 'planReference'] as const;

/**
 * What the owner asks to run (WS-C-07 inputs). No readiness, lane or status field: those are never trusted. The
 * bindings are optional in the type only: an absent one leaves the intent (or budget) check unknown, so it denies.
 */
export type DispatchRequest = {
  readonly operationId: string;
  readonly packageKey: string;
  readonly provider: string;
  readonly baseSha: string;
  /** The digest of the preview the owner confirmed (WS-C-06). */
  readonly previewDigest?: string;
  /** The id of the approved budget policy the run is charged to. */
  readonly budgetPolicyId?: string;
  /** The plan reference the run is started from. */
  readonly planReference?: string;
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
/**
 * A durable owner intent receipt (WS-23), bound to a verified subject. The bindings, expiry and consumption flag are
 * optional in the type only: an absent one is unknown and denies; a consumed or expired receipt fails (single use).
 */
export type OwnerIntent = {
  readonly operationId: string;
  readonly packageKey: string;
  readonly provider: string;
  readonly baseSha: string;
  readonly subject: string;
  readonly previewDigest?: string;
  readonly budgetPolicyId?: string;
  readonly planReference?: string;
  /** ISO 8601; the receipt is expired at or after it (compared with `asOf`). */
  readonly expiresAt?: string;
  /** True once a run was started from it. */
  readonly consumed?: boolean;
};
/**
 * An owner-approved budget policy. The engine compares; it holds no amount and no unit of its own (D-WS-53, D-WS-65;
 * the unit is open, G-139). A policy without `expiresAt` does not expire, so its check needs no `asOf`.
 */
export type BudgetPolicy = {
  readonly id?: string;
  readonly approved: boolean;
  readonly providers: readonly string[];
  readonly perRunCap: number;
  readonly remaining: number;
  readonly expiresAt?: string;
};
export type Sourced<T> = { readonly value: T; readonly sources: readonly string[] };

/** Every input is optional: an absent one is unknown, a malformed one is unknown (`invalid_evidence`); unknown denies. */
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
  /** Providers configured for this environment (spec: "provider configured"). */
  readonly providers?: Sourced<ReadonlySet<string>>;
  readonly entitlements?: Sourced<ReadonlyMap<string, 'verified' | 'unverified' | 'disabled'>>;
  readonly budget?: Sourced<BudgetPolicy>;
  /** The global active-package lock: the holding package, or null when free. */
  readonly lock?: Sourced<string | null>;
  /** Gates and their state; every one of `REQUIRED_GATES` must be listed and passed (G-116). */
  readonly approvals?: Sourced<readonly { readonly id: string; readonly passed: boolean }[]>;
  /** The time the evidence was read at (ISO 8601), for a budget or intent expiry. */
  readonly asOf?: string;
};

const SHA = /^[0-9a-f]{40}$/;
const PRODUCT = /^WP-\d{3}$/;
const WORKSPACE = /^WS-\d{2}$/;
/** Research records of the plan snapshot (FLOW 03: PF/PT/PA/PO/ED/PRK lead to a package or a decision, never run). */
const RESEARCH = /^(?:PF|PT|PA|PO|ED|PRK)-\d+$/;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const sorted = (ids: Iterable<string>) => [...new Set(ids)].sort();

// Runtime shape checks: the types above are not trusted at run time (QG-15, WS-AC-21-06).
type Guard<T> = (value: unknown) => value is T;
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;
const isString = (value: unknown): value is string => typeof value === 'string';
const optional = (value: unknown, guard: (value: unknown) => boolean) => value === undefined || guard(value);
const isStrings: Guard<readonly string[]> = (value): value is readonly string[] =>
  Array.isArray(value) && value.every(isString);
const isStringSet: Guard<ReadonlySet<string>> = (value): value is ReadonlySet<string> =>
  value instanceof Set && [...value].every(isString);
const mapOf =
  <V>(guard: (value: unknown) => boolean): Guard<ReadonlyMap<string, V>> =>
  (value): value is ReadonlyMap<string, V> =>
    value instanceof Map && [...value].every(([key, entry]) => isString(key) && guard(entry));
const finite = (value: unknown) => typeof value === 'number' && Number.isFinite(value);
const isPackage = (value: unknown) =>
  isObject(value) &&
  isString(value.id) &&
  isStrings(value.dependsOn) &&
  isStrings(value.acceptance) &&
  isStrings(value.tests);
const isLedgerEntry = (value: unknown) =>
  isObject(value) && isString(value.status) && (value.verified === null || typeof value.verified === 'boolean');
const isRegistry = (value: unknown): value is { acceptance: ReadonlySet<string>; tests: ReadonlySet<string> } =>
  isObject(value) && isStringSet(value.acceptance) && isStringSet(value.tests);
const isIntent = (value: unknown) =>
  isObject(value) &&
  (['operationId', 'packageKey', 'provider', 'baseSha', 'subject'] as const).every((key) => isString(value[key])) &&
  [...BINDINGS, 'expiresAt' as const].every((key) => optional(value[key], isString)) &&
  optional(value.consumed, (flag) => typeof flag === 'boolean');
const isIntents: Guard<readonly OwnerIntent[]> = (value): value is readonly OwnerIntent[] =>
  Array.isArray(value) && value.every(isIntent);
const ENTITLEMENTS: readonly unknown[] = ['verified', 'unverified', 'disabled'];
const isPolicy: Guard<BudgetPolicy> = (value): value is BudgetPolicy =>
  isObject(value) &&
  typeof value.approved === 'boolean' &&
  isStrings(value.providers) &&
  finite(value.perRunCap) &&
  finite(value.remaining) &&
  optional(value.expiresAt, isString) &&
  optional(value.id, isString);
const isLock: Guard<string | null> = (value): value is string | null => value === null || isString(value);
const isGates: Guard<readonly { id: string; passed: boolean }[]> = (
  value,
): value is { id: string; passed: boolean }[] =>
  Array.isArray(value) &&
  value.every((gate) => isObject(gate) && isString(gate.id) && typeof gate.passed === 'boolean');

type Read<T> =
  | { readonly state: 'absent' }
  | { readonly state: 'invalid' }
  | { readonly state: 'ok'; readonly value: T; readonly sources: readonly string[] };

/**
 * Decide one dispatch request. Pure and deterministic: the same inputs give the same result. It never throws and never
 * allows on malformed input: a malformed evidence field is unknown (`invalid_evidence`), and any exception during the
 * evaluation becomes a typed deny (`evaluation_failed`).
 */
export function evaluateDispatch(request: DispatchRequest, evidence: DispatchEvidence): DispatchDecision {
  try {
    return evaluate(request, evidence);
  } catch {
    return {
      decision: 'deny',
      reasons: [{ check: 'request', state: 'unknown', code: 'evaluation_failed', sources: [] }],
      checks: CHECKS.map((check) => ({ check, state: 'unknown', sources: [] })),
    };
  }
}

function evaluate(request: DispatchRequest, evidence: DispatchEvidence): DispatchDecision {
  const reasons: Reason[] = [];
  const passed = new Map<CheckId, readonly string[]>();
  const fail = (check: CheckId, code: ReasonCode, sources: readonly string[], extra: Partial<Reason> = {}) =>
    reasons.push({ check, state: 'fail', code, ...extra, sources });
  const unknown = (check: CheckId, code: ReasonCode, sources: readonly string[] = [], extra: Partial<Reason> = {}) =>
    reasons.push({ check, state: 'unknown', code, ...extra, sources });
  const invalid = (check: CheckId, field: string) => unknown(check, 'invalid_evidence', [], { id: field });
  const pass = (check: CheckId, sources: readonly string[]) => passed.set(check, sources);
  const has = (check: CheckId) => reasons.some((reason) => reason.check === check);

  // Evidence that is not an object is malformed as a whole: every field reads as invalid.
  const bag: Record<string, unknown> | null = isObject(evidence) ? evidence : null;
  const plain = <T>(name: keyof DispatchEvidence, guard: Guard<T>): Read<T> => {
    if (bag === null) return { state: 'invalid' };
    const raw = bag[name];
    if (raw === undefined) return { state: 'absent' };
    return guard(raw) ? { state: 'ok', value: raw, sources: [] } : { state: 'invalid' };
  };
  const read = <T>(name: keyof DispatchEvidence, guard: Guard<T>): Read<T> => {
    if (bag === null) return { state: 'invalid' };
    const raw = bag[name];
    if (raw === undefined) return { state: 'absent' };
    if (!isObject(raw) || !isStrings(raw.sources) || !guard(raw.value)) return { state: 'invalid' };
    return { state: 'ok', value: raw.value, sources: raw.sources };
  };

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

  const asOf = plain('asOf', isString);
  const now = asOf.state === 'ok' ? Date.parse(asOf.value) : Number.NaN;

  // revision (WS-AC-21-01): live main equals the request's base and the evidence's revision.
  const live = read('liveMain', isString);
  const liveSha = live.state === 'ok' && SHA.test(live.value) ? live.value : '';
  const liveSources = live.state === 'ok' ? live.sources : [];
  if (live.state === 'invalid') invalid('revision', 'liveMain');
  else if (!liveSha) unknown('revision', 'live_main_unknown', liveSources);
  const revisionRead = plain('revision', isString);
  const revision = revisionRead.state === 'ok' && SHA.test(revisionRead.value) ? revisionRead.value : '';
  if (revisionRead.state === 'invalid') invalid('revision', 'revision');
  else if (!revision) unknown('revision', 'evidence_revision_unknown');
  if (liveSha) {
    if (baseSha !== liveSha) fail('revision', 'stale_revision', liveSources);
    if (revision && revision !== liveSha) fail('revision', 'stale_source', liveSources);
    if (!has('revision')) pass('revision', liveSources);
  }

  // package (WS-AC-21-02): only a canonical executable package; a research record never runs.
  const packages = read('packages', mapOf<CanonicalPackage>(isPackage));
  const catalogue = packages.state === 'ok' ? packages.sources : [];
  let entry: CanonicalPackage | undefined;
  if (RESEARCH.test(key)) {
    const mapping = read('mapping', mapOf<string>(isString));
    const mapped = mapping.state === 'ok' ? mapping.value.get(key) : undefined;
    fail('package', 'research_item', mapped && mapping.state === 'ok' ? mapping.sources : [], {
      id: key,
      ...(mapped ? { mappedPackage: mapped } : {}),
    });
  } else if (!PRODUCT.test(key) && !WORKSPACE.test(key)) {
    fail('package', 'not_canonical', [], key ? { id: key } : {});
  } else if (packages.state === 'invalid') {
    invalid('package', 'packages');
  } else if (packages.state === 'absent') {
    unknown('package', 'catalogue_unknown', [], { id: key });
  } else {
    const found = packages.value.get(key);
    if (!found || found.id !== key) fail('package', 'unknown_package', catalogue, { id: key });
    else {
      entry = found;
      pass('package', catalogue);
    }
  }

  if (!entry) {
    // Nothing about a package that is not a resolved canonical package can be verified.
    for (const check of ['status', 'authorization', 'blockers', 'dependencies', 'acceptance'] as const) {
      unknown(check, 'not_evaluated');
    }
  } else {
    // status: only a package its own ledger row states Not started, In progress or Partially done may run. Done is not
    // run again (agent reading: nothing is left to execute); Blocked fails; any other status is unknown.
    const ledger = read('ledger', mapOf<LedgerEntry>(isLedgerEntry));
    const ledgerSources = ledger.state === 'ok' ? ledger.sources : [];
    const own = ledger.state === 'ok' ? ledger.value.get(key) : undefined;
    if (ledger.state === 'invalid') invalid('status', 'ledger');
    else if (!own || !STATUSES.includes(own.status)) {
      unknown('status', 'status_unknown', own ? ledgerSources : [], { id: key });
    } else if (own.status === 'Done') fail('status', 'already_done', ledgerSources, { id: key });
    else if (own.status === 'Blocked') fail('status', 'status_blocked', ledgerSources, { id: key });
    else if (RUNNABLE.includes(own.status)) pass('status', ledgerSources);
    else unknown('status', 'status_unknown', ledgerSources, { id: key });

    // authorization (WS-AC-21-02): the approved scope for a WP, a separate authorization for a WS.
    const product = PRODUCT.test(key);
    const name = product ? 'productScope' : 'workspaceAuthorization';
    const grant = read(name, isStringSet);
    if (grant.state === 'invalid') invalid('authorization', name);
    else if (grant.state === 'absent') unknown('authorization', 'authorization_unknown', [], { id: key });
    else if (grant.value.has(key)) pass('authorization', grant.sources);
    else fail('authorization', product ? 'out_of_scope' : 'not_authorized', grant.sources, { id: key });

    // blockers (WS-AC-21-03): every open blocker is listed.
    const blockers = read('blockers', mapOf<readonly string[]>(isStrings));
    const open = blockers.state === 'ok' ? blockers.value.get(key) : undefined;
    if (blockers.state === 'invalid') invalid('blockers', 'blockers');
    else if (blockers.state === 'absent' || !open) unknown('blockers', 'blockers_unknown', [], { id: key });
    else if (open.length) for (const id of sorted(open)) fail('blockers', 'blocked', blockers.sources, { id });
    else pass('blockers', blockers.sources);

    // dependencies (WS-AC-21-03): each prerequisite is Done with a verifiable reference in its ledger (WS-19).
    const deps = sorted(entry.dependsOn);
    if (deps.length && ledger.state === 'invalid') invalid('dependencies', 'ledger');
    else if (deps.length && ledger.state === 'absent') unknown('dependencies', 'ledger_unknown');
    else {
      for (const id of deps) {
        const record = ledger.state === 'ok' ? ledger.value.get(id) : undefined;
        if (!record || !STATUSES.includes(record.status)) {
          unknown('dependencies', 'dependency_unknown', record ? ledgerSources : [], { id });
        } else if (record.status !== 'Done') fail('dependencies', 'dependency_unmet', ledgerSources, { id });
        else if (record.verified !== true) unknown('dependencies', 'dependency_unverified', ledgerSources, { id });
      }
      if (!has('dependencies')) pass('dependencies', [...catalogue, ...(deps.length ? ledgerSources : [])]);
    }

    // acceptance (WS-AC-21-03): the package names acceptance and tests, and every id is defined.
    if (!entry.acceptance.length) fail('acceptance', 'acceptance_missing', catalogue, { id: key });
    if (!entry.tests.length) fail('acceptance', 'tests_missing', catalogue, { id: key });
    const registry = read('registry', isRegistry);
    if (registry.state === 'invalid') invalid('acceptance', 'registry');
    else if (registry.state === 'absent') unknown('acceptance', 'registry_unknown');
    else {
      for (const id of sorted(entry.acceptance)) {
        if (!registry.value.acceptance.has(id)) fail('acceptance', 'acceptance_unresolved', registry.sources, { id });
      }
      for (const id of sorted(entry.tests)) {
        if (!registry.value.tests.has(id)) fail('acceptance', 'test_unresolved', registry.sources, { id });
      }
      if (!has('acceptance')) pass('acceptance', [...catalogue, ...registry.sources]);
    }
  }

  // owner-intent (WS-AC-OPS-02, WS-C-07): one receipt for this operation that names this package, provider and base,
  // is bound to the same preview digest, budget policy and plan reference as the request, is not expired and not used.
  let intent: OwnerIntent | undefined;
  const intents = read('intents', isIntents);
  if (intents.state === 'invalid') invalid('owner-intent', 'intents');
  else if (intents.state === 'absent') unknown('owner-intent', 'owner_intent_unknown');
  else {
    const own = intents.value.filter((candidate) => candidate.operationId === operationId);
    const match = own.length === 1 ? own[0] : undefined;
    if (!own.length || !operationId) fail('owner-intent', 'owner_intent_missing', intents.sources);
    else if (!match || match.packageKey !== key || match.provider !== provider || match.baseSha !== baseSha) {
      fail('owner-intent', 'owner_intent_mismatch', intents.sources);
    } else {
      intent = match;
      for (const binding of BINDINGS) {
        const asked = field(binding);
        const given = match[binding];
        if (!asked || !text(given)) unknown('owner-intent', 'owner_intent_unbound', intents.sources, { id: binding });
        else if (given !== asked) fail('owner-intent', 'owner_intent_mismatch', intents.sources, { id: binding });
      }
      if (match.consumed === true) fail('owner-intent', 'owner_intent_consumed', intents.sources);
      else if (match.consumed !== false) {
        unknown('owner-intent', 'owner_intent_unverified', intents.sources, { id: 'consumed' });
      }
      const expiry = match.expiresAt === undefined ? Number.NaN : Date.parse(match.expiresAt);
      if (asOf.state === 'invalid') invalid('owner-intent', 'asOf');
      else if (Number.isNaN(expiry) || Number.isNaN(now)) {
        unknown('owner-intent', 'owner_intent_unverified', intents.sources, { id: 'expiresAt' });
      } else if (expiry <= now) fail('owner-intent', 'owner_intent_expired', intents.sources);
      if (!has('owner-intent')) pass('owner-intent', intents.sources);
    }
  }

  // owner-identity (WS-AC-21-04): the intent's subject is the verified owner bound to this environment.
  const owner = read('ownerSubject', isString);
  if (owner.state === 'invalid') invalid('owner-identity', 'ownerSubject');
  else if (owner.state === 'absent' || !text(owner.value)) unknown('owner-identity', 'owner_unknown');
  else if (!intent) unknown('owner-identity', 'not_evaluated', owner.sources);
  else if (intent.subject !== owner.value) fail('owner-identity', 'owner_mismatch', owner.sources);
  else pass('owner-identity', [...owner.sources, ...(intents.state === 'ok' ? intents.sources : [])]);

  // entitlement (WS-AC-21-04): the provider is configured for this environment and its entitlement is verified.
  const about = provider ? { id: provider } : {};
  const configured = read('providers', isStringSet);
  if (configured.state === 'invalid') invalid('entitlement', 'providers');
  else if (configured.state === 'absent' || !provider) unknown('entitlement', 'provider_unknown', [], about);
  else if (!configured.value.has(provider)) {
    fail('entitlement', 'provider_not_configured', configured.sources, about);
  }
  const entitlements = read(
    'entitlements',
    mapOf<string>((value) => ENTITLEMENTS.includes(value)),
  );
  const entitlement = provider && entitlements.state === 'ok' ? entitlements.value.get(provider) : undefined;
  if (entitlements.state === 'invalid') invalid('entitlement', 'entitlements');
  else if (entitlements.state === 'absent' || !entitlement) unknown('entitlement', 'entitlement_unknown', [], about);
  else if (entitlement !== 'verified') {
    fail('entitlement', 'entitlement_unverified', entitlements.sources, about);
  }
  if (!has('entitlement') && configured.state === 'ok' && entitlements.state === 'ok') {
    pass('entitlement', [...configured.sources, ...entitlements.sources]);
  }

  // budget (WS-AC-21-05): an approved policy covers the provider, has a run's cap left (remaining equal to the cap is
  // enough), has not expired and is the policy the request and its intent name. A policy without `expiresAt` does not
  // expire (no `asOf` needed); with one, an absent or unreadable `asOf` is unknown.
  const budget = read('budget', isPolicy);
  if (budget.state === 'invalid') invalid('budget', 'budget');
  else if (budget.state === 'absent') unknown('budget', 'budget_unknown');
  else {
    const policy = budget.value;
    const expiry = policy.expiresAt === undefined ? null : Date.parse(policy.expiresAt);
    if (expiry !== null && asOf.state === 'invalid') invalid('budget', 'asOf');
    else if (
      policy.perRunCap <= 0 ||
      policy.remaining < 0 ||
      (expiry !== null && (Number.isNaN(expiry) || Number.isNaN(now)))
    ) {
      unknown('budget', 'budget_unknown', budget.sources);
    } else {
      if (!policy.approved || !policy.providers.includes(provider)) fail('budget', 'budget_required', budget.sources);
      if (expiry !== null && expiry <= now) fail('budget', 'budget_expired', budget.sources);
      if (policy.remaining < policy.perRunCap) fail('budget', 'budget_exhausted', budget.sources);
      const asked = field('budgetPolicyId');
      if (!asked || !text(policy.id)) unknown('budget', 'budget_unbound', budget.sources);
      else if (policy.id !== asked) fail('budget', 'budget_mismatch', budget.sources);
      if (!has('budget')) pass('budget', budget.sources);
    }
  }

  // lock (WS-AC-21-05): the single global active-package lock is free.
  const lock = read('lock', isLock);
  if (lock.state === 'invalid') invalid('lock', 'lock');
  else if (lock.state === 'absent' || (lock.value !== null && !text(lock.value))) unknown('lock', 'lock_unknown');
  else if (lock.value !== null) fail('lock', 'locked', lock.sources, { id: lock.value });
  else pass('lock', lock.sources);

  // approvals (G-116): every listed gate has passed and every required gate is listed; an empty list is never a pass.
  const gates = read('approvals', isGates);
  if (gates.state === 'invalid') invalid('approvals', 'approvals');
  else if (gates.state === 'absent') unknown('approvals', 'approvals_unknown');
  else {
    const open = sorted(gates.value.filter((gate) => gate.passed !== true).map((gate) => gate.id));
    for (const id of open) fail('approvals', 'approval_required', gates.sources, { id });
    const listed = new Set(gates.value.map((gate) => gate.id));
    for (const id of REQUIRED_GATES)
      if (!listed.has(id)) unknown('approvals', 'approval_unknown', gates.sources, { id });
    if (!has('approvals')) pass('approvals', gates.sources);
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
