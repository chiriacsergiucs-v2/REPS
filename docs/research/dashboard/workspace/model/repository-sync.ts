// WS-20 (DP-05): continuous repository synchronization. Pure logic over a state value it is given and returns: it reads
// no environment, file or clock, opens no network connection, draws no random value and stores no secret. The caller
// injects the signing secret, `now`, ids and the facts read from the repository. Owner decision 2026-12-14
// (`goals/workspace-next5.md` > Owner answers): logic and an additive owner-only migration only
// (`20261215090000_workspace_repository_sync`); NO live webhook, GitHub App, real secret or deployed function. The live
// criteria stay open in G-129.
//
// Every function returns a typed result and never throws: malformed input and any exception are typed denials (QG-15).
// Unknown denies. No result carries the secret, the expected signature or any payload value; errors are codes only.
// Erasable TypeScript only, so Node can load it without a build step.
//
// ORDERING RULE (WS-AC-20-03, WS-AC-OPS-01). The current pointer has a version `(epoch, sequence)`, compared
// lexicographically, that only grows. A candidate snapshot arrives with two facts the caller verified from repository
// history, never from arrival order: its `sequence` (the first-parent depth of the sha on main) and its `relation` to
// the current pointer sha:
//   same        -> duplicate: nothing moves; only the verification time is refreshed
//   ancestor    -> stale: a delayed or out-of-order older commit; never replaces the pointer
//   descendant  -> advanced, and its sequence must be higher than the pointer's (else `invalid_ordering`)
//   diverged    -> reconcile_required: a force push or rewritten history; nothing moves
// A diverged head is moved only by `reconcilePointer`, an explicit approved command that starts a new epoch with a
// sequence of its own; the version still grows because the epoch does. Arrival order, delivery order and delivery time
// decide nothing.

import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/** Typed error codes (QG-15). */
export type ErrorCode =
  | 'sync_failed'
  | 'invalid_input'
  | 'invalid_state'
  | 'secret_missing'
  | 'secret_weak'
  | 'signature_missing'
  | 'signature_malformed'
  | 'signature_invalid'
  | 'invalid_delivery'
  | 'event_not_supported'
  | 'repository_not_allowed'
  | 'ref_not_tracked'
  | 'invalid_sha'
  | 'invalid_content'
  | 'delivery_conflict'
  | 'snapshot_immutable'
  | 'snapshot_missing'
  | 'sha_mismatch'
  | 'invalid_ordering'
  | 'pointer_missing'
  | 'attempt_id_in_use'
  | 'repository_mismatch'
  | 'stale_threshold_invalid'
  | 'clock_before_verification';
export type SyncError = { readonly code: ErrorCode };
export type Failure = { readonly ok: false; readonly errors: readonly SyncError[] };

/** The fields of an item that may leave the private workspace in a public snapshot. Anything else is stripped. */
export const PUBLIC_ITEM_FIELDS = ['id', 'title', 'status', 'phase'] as const;
export const RELATIONS = ['same', 'ancestor', 'descendant', 'diverged'] as const;
export type Relation = (typeof RELATIONS)[number];
export type SyncOutcome = 'initial' | 'advanced' | 'duplicate' | 'stale' | 'reconcile_required';

export type PublicItem = {
  readonly id: string;
  readonly title: string;
  readonly status?: string;
  readonly phase?: string;
};
export type PublicProjection = { readonly items: readonly PublicItem[] };
export type Delivery = {
  readonly deliveryId: string;
  readonly repository: string;
  /** The exact 40-hex main sha the push moved main to. */
  readonly sha: string;
  readonly before: string;
  readonly forced: boolean;
  /** sha-256 of the raw body, to tell a replay from a different body under the same delivery id. */
  readonly bodyDigest: string;
};
export type Receipt = {
  readonly deliveryId: string;
  readonly repository: string;
  readonly sha: string;
  readonly bodyDigest: string;
  readonly receivedAt: string;
};
export type Snapshot = {
  readonly repository: string;
  readonly sha: string;
  readonly contentDigest: string;
  readonly projection: PublicProjection;
  readonly createdAt: string;
};
export type Pointer = {
  readonly sha: string;
  readonly epoch: number;
  readonly sequence: number;
  readonly movedAt: string;
  /** The last time a read of the repository confirmed this sha; it never goes backwards. */
  readonly verifiedAt: string;
};
export type Attempt = {
  readonly attemptId: string;
  readonly kind: 'webhook' | 'repair';
  readonly outcome: SyncOutcome;
  readonly repository: string;
  readonly sha: string;
  readonly at: string;
};
export type Reconciliation = {
  readonly fromSha: string;
  readonly toSha: string;
  readonly fromEpoch: number;
  readonly toEpoch: number;
  readonly approvedBy: string;
  readonly at: string;
};
export type SyncState = {
  /** The one tracked repository, pinned at the first snapshot (which must come from an allowlisted repository). */
  readonly repository?: string;
  readonly receipts: readonly Receipt[];
  readonly snapshots: readonly Snapshot[];
  readonly attempts: readonly Attempt[];
  readonly reconciliations: readonly Reconciliation[];
  readonly pointer?: Pointer;
};

/** Facts read from the repository at one sha, verified by the caller (not by arrival order). */
export type SourceFacts = {
  readonly content: unknown;
  readonly sequence: number;
  readonly relation: Relation;
  /** When present it must equal the delivery sha: a snapshot is at the exact main sha, not a nearby one. */
  readonly sha?: string;
};

/**
 * Shortest accepted signing secret, in bytes of its UTF-8 text: the HMAC-SHA256 output size, the key length RFC 2104 §3
 * advises as the least for a hash. The exact minimum is an owner decision, open in G-129; a shorter secret is `secret_weak`.
 */
export const MIN_SECRET_LENGTH = 32;
/** Most items one snapshot may hold; a larger content is `invalid_content` (the value is an agent reading, G-129). */
export const MAX_ITEMS = 5000;
const SHA = /^[0-9a-f]{40}$/;
const ZERO_SHA = /^0{40}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const REPOSITORY = /^[A-Za-z0-9_.-]{1,100}\/[A-Za-z0-9_.-]{1,100}$/;
const SIGNATURE = /^sha256=([0-9a-f]{64})$/;
// Strict ISO 8601 with a zone (`Z` or a numeric offset): a zone-less or loose string is not a time.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/;
const isTime = (value: unknown): value is string => {
  if (typeof value !== 'string' || !ISO_TIME.test(value) || Number.isNaN(Date.parse(value))) return false;
  // A calendar date that does not exist (2026-02-31) is not a time, even where Date.parse would roll it over.
  if (Number(value.slice(11, 13)) > 23) return false;
  const [y, m, d] = value.slice(0, 10).split('-').map(Number) as [number, number, number];
  const day = new Date(Date.UTC(y, m - 1, d));
  return day.getUTCFullYear() === y && day.getUTCMonth() === m - 1 && day.getUTCDate() === d;
};
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, max = 200): value is string =>
  typeof value === 'string' && value === value.trim() && value.length >= 1 && value.length <= max;
const nonNegInt = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const posInt = (value: unknown): value is number => nonNegInt(value) && value > 0;
/** A real commit sha: 40 lowercase hex and not the all-zero value git uses for "no commit". */
const isSha = (value: unknown): value is string =>
  typeof value === 'string' && SHA.test(value) && !ZERO_SHA.test(value);
type Bytes = string | Uint8Array;
const bytesOf = (value: Bytes): Buffer => (typeof value === 'string' ? Buffer.from(value, 'utf8') : Buffer.from(value));
const isBytes = (value: unknown): value is Bytes => typeof value === 'string' || value instanceof Uint8Array;
const fail = (code: ErrorCode): Failure => ({ ok: false, errors: [{ code }] });
const sha256 = (value: Bytes) => createHash('sha256').update(bytesOf(value)).digest('hex');

/** Runs one operation; any exception, even from a hostile getter, becomes a typed denial. */
function guard<T>(operation: () => T | Failure): T | Failure {
  try {
    return operation();
  } catch {
    return fail('sync_failed');
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Webhook authentication and the repository allowlist (WS-AC-20-01)
// ---------------------------------------------------------------------------------------------------------------

/** `sha256=<hex>` of the HMAC-SHA256 of the raw body under the secret: the GitHub signature header format. */
const mac = (secret: string, body: Bytes): string =>
  'sha256=' + createHmac('sha256', secret).update(bytesOf(body)).digest('hex');
/** The secret guards shared by signing and verifying: empty is missing, under `MIN_SECRET_LENGTH` bytes is weak. */
const secretFault = (secret: unknown): Failure | undefined =>
  typeof secret !== 'string' || secret.length === 0
    ? fail('secret_missing')
    : Buffer.byteLength(secret, 'utf8') < MIN_SECRET_LENGTH
      ? fail('secret_weak')
      : undefined;
export function computeSignature(secret: unknown, body: unknown): string | Failure {
  return guard(() => {
    const fault = secretFault(secret);
    if (fault !== undefined) return fault;
    return isBytes(body) ? mac(secret as string, body) : fail('invalid_input');
  });
}

/** Verifies a signature header in constant time. The secret is a parameter; this module never reads one. */
export function verifySignature(input: { secret: unknown; body: unknown; signature: unknown }): { ok: true } | Failure {
  return guard(() => {
    if (!isObject(input)) return fail('invalid_input');
    const { secret, body, signature } = input;
    const fault = secretFault(secret);
    if (fault !== undefined) return fault;
    if (!isBytes(body)) return fail('invalid_input');
    if (typeof signature !== 'string' || signature.length === 0) return fail('signature_missing');
    const match = SIGNATURE.exec(signature);
    if (match === null) return fail('signature_malformed');
    const given = Buffer.from(match[1] as string, 'hex');
    const expected = Buffer.from(mac(secret as string, body as Bytes).slice('sha256='.length), 'hex');
    // Both are 32 bytes here, so the compare is constant time over the whole value.
    return given.length === expected.length && timingSafeEqual(given, expected)
      ? ({ ok: true } as const)
      : fail('signature_invalid');
  });
}

/**
 * Authenticates and reads one push delivery. The signature is checked over the raw body first, so a body that is not
 * signed is never parsed; then the event, the repository allowlist (exact match, an empty list denies), the tracked ref
 * (`refs/heads/main`) and the shas. Returns the delivery or a typed denial.
 */
export function acceptDelivery(input: {
  secret: unknown;
  deliveryId: unknown;
  event: unknown;
  signature: unknown;
  body: unknown;
  allowlist: unknown;
}): { ok: true; delivery: Delivery } | Failure {
  return guard(() => {
    if (!isObject(input)) return fail('invalid_input');
    const verified = verifySignature({ secret: input.secret, body: input.body, signature: input.signature });
    if (!verified.ok) return verified;
    const raw = input.body as Bytes;
    if (!text(input.deliveryId)) return fail('invalid_delivery');
    if (input.event !== 'push') return fail('event_not_supported');
    let payload: unknown;
    try {
      payload = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytesOf(raw)));
    } catch {
      return fail('invalid_delivery');
    }
    if (!isObject(payload) || !isObject(payload.repository)) return fail('invalid_delivery');
    const repository = payload.repository.full_name;
    if (typeof repository !== 'string' || !REPOSITORY.test(repository)) return fail('invalid_delivery');
    if (!Array.isArray(input.allowlist) || !input.allowlist.includes(repository)) return fail('repository_not_allowed');
    if (payload.ref !== 'refs/heads/main') return fail('ref_not_tracked');
    // A deleted branch carries an all-zero `after`; a created one an all-zero `before`. Neither moves main to a commit
    // this model orders, so both are denied (`isSha` refuses the all-zero value).
    if (payload.deleted === true || payload.created === true) return fail('event_not_supported');
    if (!isSha(payload.after) || !isSha(payload.before)) return fail('invalid_sha');
    if (payload.forced !== undefined && typeof payload.forced !== 'boolean') return fail('invalid_delivery');
    return {
      ok: true,
      delivery: {
        deliveryId: input.deliveryId,
        repository,
        sha: payload.after,
        before: payload.before,
        forced: payload.forced === true,
        bodyDigest: sha256(raw),
      },
    } as const;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------------------------

export function emptySyncState(): SyncState {
  return { receipts: [], snapshots: [], attempts: [], reconciliations: [] };
}

const isDelivery = (value: unknown): value is Delivery =>
  isObject(value) &&
  text(value.deliveryId) &&
  typeof value.repository === 'string' &&
  REPOSITORY.test(value.repository) &&
  isSha(value.sha) &&
  isSha(value.before) &&
  typeof value.forced === 'boolean' &&
  typeof value.bodyDigest === 'string' &&
  HEX64.test(value.bodyDigest);
const isSnapshot = (value: unknown): value is Snapshot =>
  isObject(value) &&
  typeof value.repository === 'string' &&
  REPOSITORY.test(value.repository) &&
  isSha(value.sha) &&
  typeof value.contentDigest === 'string' &&
  HEX64.test(value.contentDigest) &&
  isObject(value.projection) &&
  Array.isArray(value.projection.items) &&
  isTime(value.createdAt);
const isPointer = (value: unknown, snapshots: readonly Snapshot[]): value is Pointer =>
  isObject(value) &&
  isSha(value.sha) &&
  snapshots.some((s) => s.sha === value.sha) &&
  posInt(value.epoch) &&
  nonNegInt(value.sequence) &&
  isTime(value.movedAt) &&
  isTime(value.verifiedAt);
const OUTCOMES: readonly string[] = ['initial', 'advanced', 'duplicate', 'stale', 'reconcile_required'];
const isRepository = (value: unknown): value is string => typeof value === 'string' && REPOSITORY.test(value);
const isState = (value: unknown): value is SyncState =>
  isObject(value) &&
  (value.repository === undefined || isRepository(value.repository)) &&
  Array.isArray(value.receipts) &&
  value.receipts.every(
    (r) =>
      isObject(r) &&
      text(r.deliveryId) &&
      isRepository(r.repository) &&
      isSha(r.sha) &&
      typeof r.bodyDigest === 'string' &&
      HEX64.test(r.bodyDigest) &&
      isTime(r.receivedAt),
  ) &&
  Array.isArray(value.snapshots) &&
  value.snapshots.every(
    (s) =>
      isSnapshot(s) && s.repository === value.repository && s.contentDigest === sha256(JSON.stringify(s.projection)),
  ) &&
  Array.isArray(value.attempts) &&
  value.attempts.every(
    (a) =>
      isObject(a) &&
      text(a.attemptId) &&
      (a.kind === 'webhook' || a.kind === 'repair') &&
      OUTCOMES.includes(a.outcome as string) &&
      isRepository(a.repository) &&
      isSha(a.sha) &&
      isTime(a.at),
  ) &&
  new Set(value.receipts.map((r: { deliveryId: string }) => r.deliveryId)).size === value.receipts.length &&
  new Set(value.attempts.map((a: { attemptId: string }) => a.attemptId)).size === value.attempts.length &&
  Array.isArray(value.reconciliations) &&
  value.reconciliations.every(
    (r) =>
      isObject(r) &&
      isSha(r.fromSha) &&
      isSha(r.toSha) &&
      r.fromSha !== r.toSha &&
      posInt(r.fromEpoch) &&
      r.toEpoch === r.fromEpoch + 1 &&
      text(r.approvedBy) &&
      isTime(r.at),
  ) &&
  (value.pointer === undefined || isPointer(value.pointer, value.snapshots as Snapshot[]));
const badState = (): Failure => fail('invalid_state');

// ---------------------------------------------------------------------------------------------------------------
// Deduplication (WS-AC-20-02)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Records a delivery by its delivery id. The same id with the same body is a replay and changes nothing; the same id
 * with another body is `delivery_conflict`, never a replay.
 */
export function receiveDelivery(
  state: unknown,
  delivery: unknown,
  now: unknown,
): { ok: true; state: SyncState; replayed: boolean } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isDelivery(delivery) || !isTime(now)) return fail('invalid_input');
    const prior = state.receipts.find((r) => r.deliveryId === delivery.deliveryId);
    if (prior !== undefined) {
      return prior.bodyDigest === delivery.bodyDigest &&
        prior.repository === delivery.repository &&
        prior.sha === delivery.sha
        ? ({ ok: true, state, replayed: true } as const)
        : fail('delivery_conflict');
    }
    const receipt: Receipt = Object.freeze({
      deliveryId: delivery.deliveryId,
      repository: delivery.repository,
      sha: delivery.sha,
      bodyDigest: delivery.bodyDigest,
      receivedAt: now,
    });
    return { ok: true, state: { ...state, receipts: [...state.receipts, receipt] }, replayed: false } as const;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Public projection and immutable snapshots (WS-AC-20-03, WS-AC-20-05)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Reduces content to the public allowlist. An item that is not explicitly public is dropped whole; a field that is not on
 * `PUBLIC_ITEM_FIELDS` is stripped (its name is reported, never its value); an allowlisted field of the wrong shape is
 * `invalid_content` rather than a guess.
 */
export function projectPublic(
  content: unknown,
): { ok: true; projection: PublicProjection; strippedFields: string[]; droppedPrivateItems: number } | Failure {
  return guard(() => {
    if (!isObject(content) || !Array.isArray(content.items) || content.items.length > MAX_ITEMS) {
      return fail('invalid_content');
    }
    const stripped = new Set<string>(Object.keys(content).filter((k) => k !== 'items'));
    const items: PublicItem[] = [];
    let dropped = 0;
    const seen = new Set<string>();
    for (const item of content.items as unknown[]) {
      if (!isObject(item)) return fail('invalid_content');
      // Unknown denies: an item is kept only when it says `visibility: 'public'` exactly. No marker, another value, a
      // differently cased key or a `private` or `confidential` flag drops the whole item.
      const own = (key: string): unknown => (Object.hasOwn(item, key) ? item[key] : undefined);
      // Any own key that reads as private or confidential, in any case, must be strictly `false`; anything else drops it.
      const flagged = Object.keys(item).some((k) => /^(private|confidential)$/i.test(k) && item[k] !== false);
      if (own('visibility') !== 'public' || flagged) {
        dropped += 1;
        continue;
      }
      for (const key of Object.keys(item)) {
        if (!(PUBLIC_ITEM_FIELDS as readonly string[]).includes(key)) stripped.add(key);
      }
      const id = own('id');
      const title = own('title');
      if (!text(id, 500) || !text(title, 500) || seen.has(id)) return fail('invalid_content');
      seen.add(id);
      for (const optional of ['status', 'phase'] as const) {
        if (own(optional) !== undefined && !text(own(optional), 500)) return fail('invalid_content');
      }
      const out: { -readonly [K in keyof PublicItem]: PublicItem[K] } = { id, title };
      if (own('status') !== undefined) out.status = own('status') as string;
      if (own('phase') !== undefined) out.phase = own('phase') as string;
      items.push(Object.freeze(out));
    }
    return {
      ok: true,
      projection: Object.freeze({ items: Object.freeze(items) }),
      strippedFields: [...stripped],
      droppedPrivateItems: dropped,
    } as const;
  });
}

/**
 * Stores an immutable snapshot of the public projection, keyed by the exact 40-hex sha, with the sha-256 of the
 * projection as its content digest. The same sha and digest is a replay; the same sha with other content is
 * `snapshot_immutable`: a stored snapshot is never replaced.
 */
export function ingestSnapshot(
  state: unknown,
  input: unknown,
  now: unknown,
): { ok: true; state: SyncState; replayed: boolean } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isObject(input) || !isRepository(input.repository) || !isTime(now)) return fail('invalid_input');
    if (!Array.isArray(input.allowlist) || !input.allowlist.includes(input.repository)) {
      return fail('repository_not_allowed');
    }
    if (state.repository !== undefined && state.repository !== input.repository) return fail('repository_mismatch');
    if (!isSha(input.sha)) return fail('invalid_sha');
    const projected = projectPublic(input.content);
    if (!projected.ok) return projected;
    const contentDigest = sha256(JSON.stringify(projected.projection));
    const prior = state.snapshots.find((s) => s.sha === input.sha);
    if (prior !== undefined) {
      return prior.contentDigest === contentDigest && prior.repository === input.repository
        ? ({ ok: true, state, replayed: true } as const)
        : fail('snapshot_immutable');
    }
    const snapshot: Snapshot = Object.freeze({
      repository: input.repository,
      sha: input.sha,
      contentDigest,
      projection: projected.projection,
      createdAt: now,
    });
    return {
      ok: true,
      state: { ...state, repository: input.repository, snapshots: [...state.snapshots, snapshot] },
      replayed: false,
    } as const;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The atomic current pointer (WS-AC-20-03, WS-AC-OPS-01)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Moves the current pointer by the ordering rule in the file header. The snapshot must already be stored. Returns the
 * new state and the outcome; `stale`, `duplicate` and `reconcile_required` never change the pointer sha, epoch or
 * sequence.
 */
export function advancePointer(
  state: unknown,
  input: unknown,
  now: unknown,
): { ok: true; state: SyncState; outcome: SyncOutcome } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (
      !isObject(input) ||
      !isTime(now) ||
      !isSha(input.sha) ||
      !nonNegInt(input.sequence) ||
      !RELATIONS.includes(input.relation as Relation)
    ) {
      return fail('invalid_input');
    }
    const { sha, sequence } = input as { sha: string; sequence: number };
    const relation = input.relation as Relation;
    if (!state.snapshots.some((s) => s.sha === sha)) return fail('snapshot_missing');
    const current = state.pointer;
    // The pointer's verification time never goes backwards: a `now` before it is an error on every path.
    if (current !== undefined && Date.parse(now) < Date.parse(current.verifiedAt)) {
      return fail('clock_before_verification');
    }
    if (current === undefined) {
      const pointer: Pointer = Object.freeze({ sha, epoch: 1, sequence, movedAt: now, verifiedAt: now });
      return { ok: true, state: { ...state, pointer }, outcome: 'initial' } as const;
    }
    if (relation === 'same') {
      if (sha !== current.sha || sequence !== current.sequence) return fail('invalid_ordering');
      // Only the verification time moves, and never backwards.
      const verifiedAt = Date.parse(now) > Date.parse(current.verifiedAt) ? now : current.verifiedAt;
      return {
        ok: true,
        state: { ...state, pointer: Object.freeze({ ...current, verifiedAt }) },
        outcome: 'duplicate',
      } as const;
    }
    if (sha === current.sha) return fail('invalid_ordering');
    if (relation === 'ancestor') return { ok: true, state, outcome: 'stale' } as const;
    if (relation === 'diverged') return { ok: true, state, outcome: 'reconcile_required' } as const;
    if (sequence <= current.sequence) return fail('invalid_ordering');
    const pointer: Pointer = Object.freeze({ sha, epoch: current.epoch, sequence, movedAt: now, verifiedAt: now });
    return { ok: true, state: { ...state, pointer }, outcome: 'advanced' } as const;
  });
}

/**
 * The explicit, approved answer to `reconcile_required` (a force push): the pointer moves to the stored snapshot in a new
 * epoch with the sequence given, and the move is recorded. The version `(epoch, sequence)` still grows. Nothing calls
 * this on its own: a delivery or a repair only ever reports that it is required.
 */
export function reconcilePointer(
  state: unknown,
  input: unknown,
  now: unknown,
): { ok: true; state: SyncState } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isObject(input) || !isTime(now)) return fail('invalid_input');
    const current = state.pointer;
    if (current === undefined) return fail('pointer_missing');
    if (Date.parse(now) < Date.parse(current.verifiedAt)) return fail('clock_before_verification');
    if (!isSha(input.sha) || !nonNegInt(input.sequence) || !text(input.approvedBy)) return fail('invalid_input');
    if (!state.snapshots.some((s) => s.sha === input.sha)) return fail('snapshot_missing');
    if (input.sha === current.sha) return fail('invalid_input');
    const pointer: Pointer = Object.freeze({
      sha: input.sha,
      epoch: current.epoch + 1,
      sequence: input.sequence,
      movedAt: now,
      verifiedAt: now,
    });
    const record: Reconciliation = Object.freeze({
      fromSha: current.sha,
      toSha: input.sha,
      fromEpoch: current.epoch,
      toEpoch: pointer.epoch,
      approvedBy: input.approvedBy,
      at: now,
    });
    return { ok: true, state: { ...state, pointer, reconciliations: [...state.reconciliations, record] } } as const;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Webhook processing and periodic repair (WS-AC-20-04, WS-AC-OPS-01)
// ---------------------------------------------------------------------------------------------------------------

/** One snapshot-and-pointer transition and its attempt record, all or nothing. */
function applySource(
  state: SyncState,
  repository: string,
  sha: string,
  source: unknown,
  attempt: { attemptId: unknown; kind: Attempt['kind']; allowlist: unknown; forced?: boolean },
  now: string,
): { ok: true; state: SyncState; outcome: SyncOutcome } | Failure {
  if (!isObject(source)) return fail('invalid_input');
  if (source.sha !== undefined && source.sha !== sha) return fail('sha_mismatch');
  if (!text(attempt.attemptId)) return fail('invalid_input');
  if (state.attempts.some((a) => a.attemptId === attempt.attemptId)) return fail('attempt_id_in_use');
  const stored = ingestSnapshot(state, { allowlist: attempt.allowlist, repository, sha, content: source.content }, now);
  if (!stored.ok) return stored;
  // A forced push is not a fast-forward: a claimed descendant is inconsistent with it, so it is treated as diverged and
  // reaches `reconcile_required` rather than moving the pointer.
  const relation = attempt.forced === true && source.relation === 'descendant' ? 'diverged' : source.relation;
  const moved = advancePointer(stored.state, { sha, sequence: source.sequence, relation }, now);
  if (!moved.ok) return moved;
  const record: Attempt = Object.freeze({
    attemptId: attempt.attemptId,
    kind: attempt.kind,
    outcome: moved.outcome,
    repository,
    sha,
    at: now,
  });
  return { ok: true, state: { ...moved.state, attempts: [...moved.state.attempts, record] }, outcome: moved.outcome };
}

/**
 * Handles one authenticated delivery: receipt (de-duplicated), then the snapshot and the pointer from the facts read at
 * the delivery sha. A repeated delivery id returns the state unchanged and `replayed`. A failure leaves the given state
 * untouched, so a receipt is never kept without its outcome.
 */
export function processDelivery(
  state: unknown,
  input: unknown,
  now: unknown,
): { ok: true; state: SyncState; outcome: SyncOutcome | 'replayed'; replayed: boolean } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isObject(input) || !isDelivery(input.delivery) || !isTime(now)) return fail('invalid_input');
    const delivery = input.delivery;
    const received = receiveDelivery(state, delivery, now);
    if (!received.ok) return received;
    if (!Array.isArray(input.allowlist) || !input.allowlist.includes(delivery.repository)) {
      return fail('repository_not_allowed');
    }
    if (state.repository !== undefined && state.repository !== delivery.repository) return fail('repository_mismatch');
    if (received.replayed) return { ok: true, state, outcome: 'replayed', replayed: true } as const;
    const applied = applySource(
      received.state,
      delivery.repository,
      delivery.sha,
      input.source,
      { attemptId: input.attemptId, kind: 'webhook', allowlist: input.allowlist, forced: delivery.forced },
      now,
    );
    if (!applied.ok) return applied;
    return { ok: true, state: applied.state, outcome: applied.outcome, replayed: false } as const;
  });
}

/**
 * The periodic repair: it reads main's head directly (the caller passes what it read), whatever deliveries did or did not
 * arrive, so a missed event is recovered by the next repair (`recovered`). A head that is current only refreshes the
 * verification time; an older head is stale; a rewritten history asks for reconciliation. One attempt id is applied once.
 */
export function repairSync(
  state: unknown,
  input: unknown,
  now: unknown,
): { ok: true; state: SyncState; outcome: SyncOutcome; recovered: boolean; replayed: boolean } | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isObject(input) || !isTime(now) || !isRepository(input.repository)) return fail('invalid_input');
    if (!text(input.attemptId)) return fail('invalid_input');
    if (!isObject(input.head)) return fail('invalid_input');
    if (!isSha(input.head.sha)) return fail('invalid_sha');
    if (!Array.isArray(input.allowlist) || !input.allowlist.includes(input.repository)) {
      return fail('repository_not_allowed');
    }
    if (state.repository !== undefined && state.repository !== input.repository) return fail('repository_mismatch');
    const prior = state.attempts.find((a) => a.attemptId === input.attemptId);
    if (prior !== undefined) {
      // A replay is the same repair of the same head; an id reused for another head, repository or kind is refused.
      return prior.kind === 'repair' && prior.repository === input.repository && prior.sha === input.head.sha
        ? ({ ok: true, state, outcome: prior.outcome, recovered: false, replayed: true } as const)
        : fail('attempt_id_in_use');
    }
    const applied = applySource(
      state,
      input.repository,
      input.head.sha,
      input.head,
      { attemptId: input.attemptId, kind: 'repair', allowlist: input.allowlist },
      now,
    );
    if (!applied.ok) return applied;
    return {
      ok: true,
      state: applied.state,
      outcome: applied.outcome,
      recovered: applied.outcome === 'advanced' || applied.outcome === 'initial',
      replayed: false,
    } as const;
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Stale status (WS-AC-20-05)
// ---------------------------------------------------------------------------------------------------------------

export type SyncStatus =
  | { readonly ok: true; readonly status: 'never_synced' }
  | {
      readonly ok: true;
      readonly status: 'fresh' | 'stale';
      readonly ageSeconds: number;
      readonly sha: string;
      readonly lastVerifiedAt: string;
    };

/**
 * Freshness of the current pointer: its age since the last verification, against a stale-after threshold that is an
 * owner decision and so has no default here (G-129). Age beyond the threshold is stale; exactly the threshold is fresh.
 * A `now` before the last verification is an error, not a clamped zero.
 */
export function syncStatus(state: unknown, input: unknown): SyncStatus | Failure {
  return guard(() => {
    if (!isState(state)) return badState();
    if (!isObject(input)) return fail('invalid_input');
    if (!posInt(input.staleAfterSeconds)) return fail('stale_threshold_invalid');
    if (!isTime(input.now)) return fail('invalid_input');
    const pointer = state.pointer;
    if (pointer === undefined) return { ok: true, status: 'never_synced' } as const;
    const ageMs = Date.parse(input.now) - Date.parse(pointer.verifiedAt);
    if (ageMs < 0) return fail('clock_before_verification');
    const ageSeconds = ageMs / 1000;
    return {
      ok: true,
      status: ageSeconds > input.staleAfterSeconds ? 'stale' : 'fresh',
      ageSeconds,
      sha: pointer.sha,
      lastVerifiedAt: pointer.verifiedAt,
    } as const;
  });
}
