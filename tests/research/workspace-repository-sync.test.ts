// WS-20 (DP-05): continuous repository synchronization, as pure logic on fixtures. Owner decision 2026-12-14
// (`goals/workspace-next5.md` > Owner answers): logic and an additive owner-only migration only; no live webhook, no
// GitHub App, no real secret, no deployed function. The signing secret below is a fake value assembled inside the test;
// the model takes it as a parameter. The database half (receipts, immutable snapshots, forward-only pointer) is checked
// in supabase/tests/workspace_repository_sync.sql. The live criteria stay open in G-129.
import { createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MAX_ITEMS,
  MIN_SECRET_LENGTH,
  PUBLIC_ITEM_FIELDS,
  acceptDelivery,
  advancePointer,
  computeSignature,
  emptySyncState,
  ingestSnapshot,
  processDelivery,
  projectPublic,
  receiveDelivery,
  reconcilePointer,
  repairSync,
  syncStatus,
  verifySignature,
  type Failure,
  type SyncState,
} from '../../docs/research/dashboard/workspace/model/repository-sync.ts';

const MODULE = 'docs/research/dashboard/workspace/model/repository-sync.ts';
// A clearly fake value, built here from words; nothing token-shaped is committed.
const SECRET = ['fake', 'signing', 'value', 'for', 'tests', 'only'].join('-');
const OTHER_SECRET = ['another', 'fake', 'value', 'for', 'a', 'wrong', 'key', 'test'].join('-');
const REPO = 'example-org/example-repo';
const ALLOW = [REPO];
const sha = (n: number) => n.toString(16).padStart(40, '0');
const T0 = '2026-12-15T10:00:00Z';
const T1 = '2026-12-15T10:05:00Z';
const T2 = '2026-12-15T11:00:00Z';
const content = (title = 'Item one') => ({
  items: [{ id: 'WS-01', title, status: 'done', phase: 'p1', visibility: 'public' }],
});

function body(after: number, extra: Record<string, unknown> = {}, repo = REPO) {
  return JSON.stringify({
    ref: 'refs/heads/main',
    before: sha(after + 1000),
    after: sha(after),
    forced: false,
    repository: { full_name: repo },
    ...extra,
  });
}
function delivery(deliveryId: string, after: number, extra: Record<string, unknown> = {}, repo = REPO) {
  const raw = body(after, extra, repo);
  return acceptDelivery({
    secret: SECRET,
    deliveryId,
    event: 'push',
    signature: signOf(SECRET, raw),
    body: raw,
    allowlist: ALLOW,
  });
}
const codes = (r: Failure) => r.errors.map((e) => e.code);
/** A signature the model computed; a typed failure would fail the test here. */
function signOf(secret: string, body: string | Uint8Array): string {
  const r = computeSignature(secret, body);
  if (typeof r !== 'string') throw new Error('signature expected');
  return r;
}
function must<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  expect(r.ok).toBe(true);
  return r as Extract<T, { ok: true }>;
}
function seed(n: number): SyncState {
  const s = must(
    ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(n), content: content() }, T0),
  ).state;
  return must(advancePointer(s, { sha: sha(n), sequence: n, relation: 'descendant' }, T0)).state;
}

describe('WS-T-20-01 webhook authentication and repository allowlist', () => {
  it('accepts a correctly signed push to main of an allowlisted repository', () => {
    const r = must(delivery('d-1', 5));
    expect(r.delivery).toMatchObject({ deliveryId: 'd-1', repository: REPO, sha: sha(5), forced: false });
  });

  it('denies a missing, malformed, wrong-secret and tampered signature with a typed error', () => {
    const raw = body(5);
    const sign = signOf(SECRET, raw);
    const base = { secret: SECRET, deliveryId: 'd-1', event: 'push', body: raw, allowlist: ALLOW };
    expect(codes(acceptDelivery({ ...base, signature: '' }) as Failure)).toEqual(['signature_missing']);
    expect(codes(acceptDelivery({ ...base, signature: sign.replace('sha256=', 'sha1=') }) as Failure)).toEqual([
      'signature_malformed',
    ]);
    expect(codes(acceptDelivery({ ...base, signature: sign.slice(0, -2) }) as Failure)).toEqual([
      'signature_malformed',
    ]);
    expect(codes(acceptDelivery({ ...base, signature: signOf(OTHER_SECRET, raw) }) as Failure)).toEqual([
      'signature_invalid',
    ]);
    expect(codes(acceptDelivery({ ...base, signature: sign, body: raw + ' ' }) as Failure)).toEqual([
      'signature_invalid',
    ]);
    expect(verifySignature({ secret: SECRET, body: raw, signature: sign })).toEqual({ ok: true });
  });

  it('denies when the secret is absent or not a string: unknown denies', () => {
    const raw = body(5);
    for (const secret of [undefined, null, '', 7, {}]) {
      const r = verifySignature({ secret, body: raw, signature: signOf(SECRET, raw) } as never);
      expect(r.ok).toBe(false);
      expect(codes(r as Failure)).toEqual(['secret_missing']);
    }
  });

  it('denies a repository that is not on the allowlist, an empty allowlist and a case change', () => {
    expect(codes(delivery('d-1', 5, {}, 'other-org/other-repo') as Failure)).toEqual(['repository_not_allowed']);
    expect(codes(delivery('d-1', 5, {}, 'Example-Org/Example-Repo') as Failure)).toEqual(['repository_not_allowed']);
    const raw = body(5);
    const r = acceptDelivery({
      secret: SECRET,
      deliveryId: 'd-1',
      event: 'push',
      signature: signOf(SECRET, raw),
      body: raw,
      allowlist: [],
    });
    expect(codes(r as Failure)).toEqual(['repository_not_allowed']);
  });

  it('checks the signature before it reads the body: an unsigned body names no repository error', () => {
    const raw = body(5, {}, 'other-org/other-repo');
    const r = acceptDelivery({
      secret: SECRET,
      deliveryId: 'd-1',
      event: 'push',
      signature: signOf(OTHER_SECRET, raw),
      body: raw,
      allowlist: ALLOW,
    });
    expect(codes(r as Failure)).toEqual(['signature_invalid']);
  });

  it('refuses events and refs it does not track, and a bad delivery id or sha', () => {
    const sig = (raw: string) => signOf(SECRET, raw);
    const attempt = (event: string, raw: string, deliveryId = 'd-1') =>
      acceptDelivery({
        secret: SECRET,
        deliveryId,
        event,
        signature: sig(raw),
        body: raw,
        allowlist: ALLOW,
      }) as Failure;
    expect(codes(attempt('ping', body(5)))).toEqual(['event_not_supported']);
    expect(codes(attempt('push', body(5, { ref: 'refs/heads/feature' })))).toEqual(['ref_not_tracked']);
    expect(codes(attempt('push', body(5, { after: 'ABC' })))).toEqual(['invalid_sha']);
    expect(codes(attempt('push', '{not json'))).toEqual(['invalid_delivery']);
    expect(codes(attempt('push', body(5), ''))).toEqual(['invalid_delivery']);
  });

  it('never puts the secret or the expected signature in any result', () => {
    const raw = body(5);
    const expected = signOf(SECRET, raw);
    const results = [
      verifySignature({ secret: SECRET, body: raw, signature: signOf(OTHER_SECRET, raw) }),
      verifySignature({ secret: SECRET, body: raw, signature: 'sha256=zz' }),
      verifySignature({ secret: SECRET, body: raw, signature: '' }),
      delivery('d-1', 5, {}, 'other-org/other-repo'),
      delivery('d-1', 5),
    ];
    for (const r of results) {
      const text = JSON.stringify(r);
      expect(text).not.toContain(SECRET);
      expect(text).not.toContain(OTHER_SECRET);
      expect(text).not.toContain(expected);
    }
  });

  it('is pure: it reads no environment, file, network, clock or random value, and holds no secret', () => {
    const source = readFileSync(MODULE, 'utf8');
    for (const banned of [
      /process\.env/,
      /node:fs/,
      /node:http/,
      /\bfetch\(/,
      /Date\.now/,
      /new Date\(\)/,
      /Math\.random/,
      /randomUUID/,
      /randomBytes/,
    ]) {
      expect(source).not.toMatch(banned);
    }
    expect(source).not.toMatch(/(ghp|gho|ghs|github_pat)_[A-Za-z0-9]{10,}/);
  });
});

describe('WS-T-20-02 deduplicate repeated deliveries', () => {
  it('records a delivery once and replays a repeat without changing state', () => {
    const d = must(delivery('d-1', 5)).delivery;
    const first = must(receiveDelivery(emptySyncState(), d, T0));
    expect(first.replayed).toBe(false);
    expect(first.state.receipts).toHaveLength(1);
    const again = must(receiveDelivery(first.state, d, T1));
    expect(again.replayed).toBe(true);
    expect(again.state).toEqual(first.state);
    expect(again.state.receipts[0]?.receivedAt).toBe(T0);
  });

  it('turns a repeated delivery into no second snapshot, attempt or pointer move', () => {
    const d = must(delivery('d-1', 5)).delivery;
    const src = { content: content(), sequence: 5, relation: 'descendant' as const };
    const first = must(
      processDelivery(emptySyncState(), { allowlist: ALLOW, delivery: d, source: src, attemptId: 'a-1' }, T0),
    );
    const again = must(
      processDelivery(first.state, { allowlist: ALLOW, delivery: d, source: src, attemptId: 'a-2' }, T1),
    );
    expect(again.replayed).toBe(true);
    expect(again.state).toEqual(first.state);
    expect(again.state.attempts).toHaveLength(1);
  });

  it('treats the same delivery id with a different body as a conflict, never a replay', () => {
    const a = must(delivery('d-1', 5)).delivery;
    const b = must(delivery('d-1', 6)).delivery;
    const s = must(receiveDelivery(emptySyncState(), a, T0)).state;
    expect(codes(receiveDelivery(s, b, T1) as Failure)).toEqual(['delivery_conflict']);
  });

  it('keeps distinct delivery ids of one commit separate receipts', () => {
    const s1 = must(receiveDelivery(emptySyncState(), must(delivery('d-1', 5)).delivery, T0)).state;
    const s2 = must(receiveDelivery(s1, must(delivery('d-2', 5)).delivery, T1)).state;
    expect(s2.receipts.map((r) => r.deliveryId)).toEqual(['d-1', 'd-2']);
  });
});

describe('WS-T-20-03 immutable snapshots and a pointer that never moves backwards', () => {
  it('keys a snapshot by the exact 40-hex main sha with a content digest and stores it immutably', () => {
    const r = must(
      ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content() }, T0),
    );
    const snap = r.state.snapshots[0];
    expect(snap).toMatchObject({ repository: REPO, sha: sha(5), createdAt: T0 });
    expect(snap?.contentDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(Object.isFrozen(snap)).toBe(true);
    for (const bad of ['abc', sha(10).toUpperCase(), sha(5) + '0', 'main']) {
      expect(
        codes(
          ingestSnapshot(
            emptySyncState(),
            { allowlist: ALLOW, repository: REPO, sha: bad, content: content() },
            T0,
          ) as Failure,
        ),
      ).toEqual(['invalid_sha']);
    }
  });

  it('is deterministic: the same content gives the same digest; changed content a different one', () => {
    const d = (c: unknown) =>
      must(ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(5), content: c }, T0)).state
        .snapshots[0]?.contentDigest;
    expect(d(content())).toBe(d(content()));
    expect(d(content('Other'))).not.toBe(d(content()));
  });

  it('replays the same snapshot and refuses to replace one: a snapshot is immutable', () => {
    const s = must(
      ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content() }, T0),
    ).state;
    const again = must(ingestSnapshot(s, { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content() }, T1));
    expect(again.replayed).toBe(true);
    expect(again.state).toEqual(s);
    expect(
      codes(
        ingestSnapshot(
          s,
          { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content('Changed') },
          T1,
        ) as Failure,
      ),
    ).toEqual(['snapshot_immutable']);
  });

  it('sets the first pointer, then moves only to a descendant with a higher sequence', () => {
    const s0 = must(
      ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content() }, T0),
    ).state;
    const first = must(advancePointer(s0, { sha: sha(5), sequence: 5, relation: 'descendant' }, T0));
    expect(first.outcome).toBe('initial');
    expect(first.state.pointer).toMatchObject({ sha: sha(5), epoch: 1, sequence: 5 });
    const s1 = must(
      ingestSnapshot(first.state, { allowlist: ALLOW, repository: REPO, sha: sha(6), content: content() }, T1),
    ).state;
    const moved = must(advancePointer(s1, { sha: sha(6), sequence: 6, relation: 'descendant' }, T1));
    expect(moved.outcome).toBe('advanced');
    expect(moved.state.pointer).toMatchObject({ sha: sha(6), epoch: 1, sequence: 6, movedAt: T1 });
  });

  it('never replaces the pointer with an older snapshot, and a duplicate changes nothing but verification time', () => {
    const s0 = seed(6);
    const withOld = must(
      ingestSnapshot(s0, { allowlist: ALLOW, repository: REPO, sha: sha(5), content: content() }, T1),
    ).state;
    const older = must(advancePointer(withOld, { sha: sha(5), sequence: 5, relation: 'ancestor' }, T1));
    expect(older.outcome).toBe('stale');
    expect(older.state.pointer).toEqual(withOld.pointer);
    const dup = must(advancePointer(s0, { sha: sha(6), sequence: 6, relation: 'same' }, T1));
    expect(dup.outcome).toBe('duplicate');
    expect(dup.state.pointer).toMatchObject({ sha: sha(6), sequence: 6, movedAt: T0, verifiedAt: T1 });
  });

  it('rejects a pointer move without a stored snapshot, and a contradictory ordering', () => {
    const s = seed(6);
    expect(codes(advancePointer(s, { sha: sha(7), sequence: 7, relation: 'descendant' }, T1) as Failure)).toEqual([
      'snapshot_missing',
    ]);
    const s7 = must(
      ingestSnapshot(s, { allowlist: ALLOW, repository: REPO, sha: sha(7), content: content() }, T1),
    ).state;
    expect(codes(advancePointer(s7, { sha: sha(7), sequence: 6, relation: 'descendant' }, T1) as Failure)).toEqual([
      'invalid_ordering',
    ]);
    expect(codes(advancePointer(s7, { sha: sha(6), sequence: 9, relation: 'same' }, T1) as Failure)).toEqual([
      'invalid_ordering',
    ]);
    expect(
      codes(advancePointer(s7, { sha: sha(7), sequence: 7, relation: 'sideways' as never }, T1) as Failure),
    ).toEqual(['invalid_input']);
  });

  it('reconciles a force push explicitly: no silent move, then a new epoch that still orders forward', () => {
    const s0 = seed(6);
    const s1 = must(
      ingestSnapshot(s0, { allowlist: ALLOW, repository: REPO, sha: sha(99), content: content('Rewritten') }, T1),
    ).state;
    const forced = must(advancePointer(s1, { sha: sha(99), sequence: 3, relation: 'diverged' }, T1));
    expect(forced.outcome).toBe('reconcile_required');
    expect(forced.state.pointer).toEqual(s1.pointer);
    expect(forced.state.reconciliations).toEqual([]);

    expect(codes(reconcilePointer(forced.state, { sha: sha(99), sequence: 3, approvedBy: '' }, T2) as Failure)).toEqual(
      ['invalid_input'],
    );
    const done = must(reconcilePointer(forced.state, { sha: sha(99), sequence: 3, approvedBy: 'owner-1' }, T2));
    expect(done.state.pointer).toMatchObject({ sha: sha(99), epoch: 2, sequence: 3, movedAt: T2 });
    expect(done.state.reconciliations).toEqual([
      { fromSha: sha(6), toSha: sha(99), fromEpoch: 1, toEpoch: 2, approvedBy: 'owner-1', at: T2 },
    ]);
    // The old history is now behind: an old sha cannot take the pointer back, in a lower sequence or a higher one.
    const old = must(
      ingestSnapshot(done.state, { allowlist: ALLOW, repository: REPO, sha: sha(7), content: content() }, T2),
    ).state;
    expect(must(advancePointer(old, { sha: sha(7), sequence: 7, relation: 'diverged' }, T2)).outcome).toBe(
      'reconcile_required',
    );
    expect(must(advancePointer(old, { sha: sha(7), sequence: 7, relation: 'diverged' }, T2)).state.pointer).toEqual(
      done.state.pointer,
    );
  });

  it('refuses a reconcile with no pointer, an unknown snapshot or the sha it already points at', () => {
    expect(
      codes(reconcilePointer(emptySyncState(), { sha: sha(1), sequence: 1, approvedBy: 'o' }, T0) as Failure),
    ).toEqual(['pointer_missing']);
    const s = seed(6);
    expect(codes(reconcilePointer(s, { sha: sha(9), sequence: 1, approvedBy: 'o' }, T0) as Failure)).toEqual([
      'snapshot_missing',
    ]);
    expect(codes(reconcilePointer(s, { sha: sha(6), sequence: 1, approvedBy: 'o' }, T0) as Failure)).toEqual([
      'invalid_input',
    ]);
  });

  it('a force push delivery reaches reconcile_required through processDelivery and moves nothing', () => {
    const s0 = seed(6);
    const d = must(delivery('d-9', 99, { forced: true })).delivery;
    expect(d.forced).toBe(true);
    const r = must(
      processDelivery(
        s0,
        {
          allowlist: ALLOW,
          delivery: d,
          source: { content: content('x'), sequence: 2, relation: 'diverged' },
          attemptId: 'a-9',
        },
        T1,
      ),
    );
    expect(r.outcome).toBe('reconcile_required');
    expect(r.state.pointer).toEqual(s0.pointer);
    expect(r.state.attempts[0]).toMatchObject({ attemptId: 'a-9', kind: 'webhook', outcome: 'reconcile_required' });
  });
});

describe('WS-T-OPS-01 delayed and out-of-order events cannot move the pointer backwards', () => {
  const permutations = <T>(xs: readonly T[]): T[][] =>
    xs.length <= 1
      ? [[...xs]]
      : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));

  it('ends on the newest snapshot, and the (epoch, sequence) order never decreases, in every delivery order', () => {
    // `relation` below is derived from the same sequence the model orders by, so this proves the model is correct given
    // truthful caller facts; it is not an independent ancestry check (that needs the live repository, G-129).
    const chain = [1, 2, 3, 4, 5];
    const orders = permutations(chain);
    expect(orders).toHaveLength(120);
    for (const order of orders) {
      let state = emptySyncState();
      let lastEpoch = 0;
      let lastSequence = 0;
      order.forEach((n, i) => {
        const current = state.pointer;
        const relation =
          current === undefined
            ? 'descendant'
            : n > current.sequence
              ? 'descendant'
              : n === current.sequence
                ? 'same'
                : 'ancestor';
        const d = must(delivery(`d-${i}-${n}`, n)).delivery;
        const r = must(
          processDelivery(
            state,
            {
              allowlist: ALLOW,
              delivery: d,
              source: { content: content(`t${n}`), sequence: n, relation },
              attemptId: `a-${i}`,
            },
            T0,
          ),
        );
        state = r.state;
        const p = state.pointer;
        expect(p).toBeDefined();
        const epoch = p?.epoch ?? 0;
        const sequence = p?.sequence ?? 0;
        expect(epoch > lastEpoch || (epoch === lastEpoch && sequence >= lastSequence)).toBe(true);
        lastEpoch = epoch;
        lastSequence = sequence;
      });
      expect(state.pointer?.sha).toBe(sha(5));
      expect(state.snapshots).toHaveLength(5);
    }
  });

  it('a delayed delivery of an old commit, after a newer one, is recorded and stale', () => {
    const s = seed(6);
    const d = must(delivery('late', 4)).delivery;
    const r = must(
      processDelivery(
        s,
        {
          allowlist: ALLOW,
          delivery: d,
          source: { content: content('old'), sequence: 4, relation: 'ancestor' },
          attemptId: 'a-late',
        },
        T1,
      ),
    );
    expect(r.outcome).toBe('stale');
    expect(r.state.pointer).toEqual(s.pointer);
    expect(r.state.snapshots.map((x) => x.sha)).toContain(sha(4));
  });

  it('denies an invalid signature and leaves the state untouched', () => {
    const raw = body(7);
    const r = acceptDelivery({
      secret: SECRET,
      deliveryId: 'd-bad',
      event: 'push',
      signature: signOf(OTHER_SECRET, raw),
      body: raw,
      allowlist: ALLOW,
    });
    expect(r.ok).toBe(false);
  });

  it('rejects a damaged state value instead of reading it', () => {
    const d = must(delivery('d-1', 5)).delivery;
    for (const bad of [undefined, null, {}, { receipts: 1 }, { ...emptySyncState(), pointer: { sha: sha(1) } }]) {
      expect(codes(receiveDelivery(bad as never, d, T0) as Failure)).toEqual(['invalid_state']);
    }
  });

  it('rejects loose or zone-less times', () => {
    const d = must(delivery('d-1', 5)).delivery;
    for (const bad of ['', '2026-12-15', '2026-12-15T10:00:00', 'yesterday', 7]) {
      expect(codes(receiveDelivery(emptySyncState(), d, bad as never) as Failure)).toEqual(['invalid_input']);
    }
  });
});

describe('WS-T-20-04 periodic repair recovers missed events', () => {
  it('moves the pointer to a main head whose webhooks never arrived, and records a repair attempt', () => {
    const s = seed(3);
    // Deliveries for 4 and 5 were lost. The periodic read of main finds 5.
    const r = must(
      repairSync(
        s,
        {
          allowlist: ALLOW,
          repository: REPO,
          head: { sha: sha(5), content: content('five'), sequence: 5, relation: 'descendant' },
          attemptId: 'rep-1',
        },
        T1,
      ),
    );
    expect(r.outcome).toBe('advanced');
    expect(r.recovered).toBe(true);
    expect(r.state.pointer).toMatchObject({ sha: sha(5), sequence: 5, verifiedAt: T1 });
    expect(r.state.attempts.at(-1)).toMatchObject({
      attemptId: 'rep-1',
      kind: 'repair',
      outcome: 'advanced',
      sha: sha(5),
    });
  });

  it('repair on an up-to-date pointer only refreshes the verification time', () => {
    const s = seed(3);
    const r = must(
      repairSync(
        s,
        {
          allowlist: ALLOW,
          repository: REPO,
          head: { sha: sha(3), content: content(), sequence: 3, relation: 'same' },
          attemptId: 'rep-2',
        },
        T1,
      ),
    );
    expect(r.outcome).toBe('duplicate');
    expect(r.recovered).toBe(false);
    expect(r.state.pointer).toMatchObject({ sha: sha(3), movedAt: T0, verifiedAt: T1 });
  });

  it('repair finds a rewritten history and asks for reconciliation instead of moving back', () => {
    const s = seed(6);
    const r = must(
      repairSync(
        s,
        {
          allowlist: ALLOW,
          repository: REPO,
          head: { sha: sha(77), content: content('rw'), sequence: 2, relation: 'diverged' },
          attemptId: 'rep-3',
        },
        T1,
      ),
    );
    expect(r.outcome).toBe('reconcile_required');
    expect(r.state.pointer).toEqual(s.pointer);
  });

  it('is idempotent per attempt id and never moves the pointer on a repair of an older head', () => {
    const s = seed(6);
    const input = {
      allowlist: ALLOW,
      repository: REPO,
      head: { sha: sha(2), content: content('two'), sequence: 2, relation: 'ancestor' as const },
      attemptId: 'rep-4',
    };
    const first = must(repairSync(s, input, T1));
    expect(first.outcome).toBe('stale');
    expect(first.state.pointer).toEqual(s.pointer);
    const again = must(repairSync(first.state, input, T2));
    expect(again.replayed).toBe(true);
    expect(again.state).toEqual(first.state);
  });

  it('a failed repair records nothing and leaves the state as it was', () => {
    const s = seed(3);
    const r = repairSync(
      s,
      {
        allowlist: ALLOW,
        repository: REPO,
        head: { sha: 'bad', content: content(), sequence: 5, relation: 'descendant' },
        attemptId: 'rep-5',
      },
      T1,
    );
    expect(codes(r as Failure)).toEqual(['invalid_sha']);
    expect(s.attempts).toEqual([]);
  });
});

describe('WS-T-20-05 stale status is visible and private data is excluded', () => {
  it('reports never_synced, fresh and stale from the injected now and the owner-supplied threshold', () => {
    expect(must(syncStatus(emptySyncState(), { now: T0, staleAfterSeconds: 600 }))).toMatchObject({
      status: 'never_synced',
    });
    const s = seed(5);
    const fresh = must(syncStatus(s, { now: '2026-12-15T10:10:00Z', staleAfterSeconds: 600 }));
    expect(fresh).toMatchObject({ status: 'fresh', ageSeconds: 600, sha: sha(5), lastVerifiedAt: T0 });
    const stale = must(syncStatus(s, { now: '2026-12-15T10:10:01Z', staleAfterSeconds: 600 }));
    expect(stale).toMatchObject({ status: 'stale', ageSeconds: 601 });
    const refreshed = must(
      repairSync(
        s,
        {
          allowlist: ALLOW,
          repository: REPO,
          head: { sha: sha(5), content: content(), sequence: 5, relation: 'same' },
          attemptId: 'r',
        },
        '2026-12-15T10:09:00Z',
      ),
    );
    expect(must(syncStatus(refreshed.state, { now: '2026-12-15T10:15:00Z', staleAfterSeconds: 600 })).status).toBe(
      'fresh',
    );
  });

  it('has no default threshold: a missing or invalid one is a typed error, and time must not run backwards', () => {
    const s = seed(5);
    for (const bad of [undefined, 0, -1, 1.5, '600', Number.NaN]) {
      expect(codes(syncStatus(s, { now: T1, staleAfterSeconds: bad as never }) as Failure)).toEqual([
        'stale_threshold_invalid',
      ]);
    }
    expect(codes(syncStatus(s, { now: '2026-12-15T09:00:00Z', staleAfterSeconds: 600 }) as Failure)).toEqual([
      'clock_before_verification',
    ]);
    expect(codes(syncStatus(s, { now: 'soon', staleAfterSeconds: 600 }) as Failure)).toEqual(['invalid_input']);
  });

  it('projects only allowlisted fields and drops private items; private values never reach the snapshot', () => {
    const PRIVATE_NOTE = 'private-note-body-should-not-appear';
    const raw = {
      items: [
        {
          id: 'WS-01',
          title: 'Public title',
          status: 'done',
          phase: 'p1',
          visibility: 'public',
          note: PRIVATE_NOTE,
          ownerEmail: 'a@example.test',
        },
        { id: 'WS-02', title: 'Hidden', status: 'open', visibility: 'private' },
      ],
      privateNotes: [PRIVATE_NOTE],
    };
    const p = must(projectPublic(raw));
    expect(p.projection.items).toEqual([{ id: 'WS-01', title: 'Public title', status: 'done', phase: 'p1' }]);
    expect(p.strippedFields.sort()).toEqual(['note', 'ownerEmail', 'privateNotes', 'visibility']);
    expect(p.droppedPrivateItems).toBe(1);
    expect(JSON.stringify(p)).not.toContain(PRIVATE_NOTE);
    const s = must(
      ingestSnapshot(emptySyncState(), { allowlist: ALLOW, repository: REPO, sha: sha(5), content: raw }, T0),
    ).state;
    expect(JSON.stringify(s)).not.toContain(PRIVATE_NOTE);
    expect(JSON.stringify(s)).not.toContain('a@example.test');
    expect(
      Object.keys(s.snapshots[0]?.projection.items[0] ?? {}).every((k) =>
        (PUBLIC_ITEM_FIELDS as readonly string[]).includes(k),
      ),
    ).toBe(true);
  });

  it('rejects content whose public fields have an unsupported shape instead of guessing', () => {
    for (const bad of [
      null,
      [],
      { items: 'x' },
      { items: [null] },
      { items: [{ id: 'a', title: 7, visibility: 'public' }] },
      { items: [{ title: 'no id', visibility: 'public' }] },
    ]) {
      expect(codes(projectPublic(bad) as Failure)).toEqual(['invalid_content']);
    }
  });
});

describe('WS-T-20 verified atomic snapshot at the exact main sha, end to end', () => {
  it('signed delivery -> receipt -> immutable snapshot -> pointer, as one pure function returning a new state (not a transaction test)', () => {
    const d = must(delivery('d-1', 5)).delivery;
    const ok = must(
      processDelivery(
        emptySyncState(),
        {
          allowlist: ALLOW,
          delivery: d,
          source: { content: content(), sequence: 5, relation: 'descendant' },
          attemptId: 'a-1',
        },
        T0,
      ),
    );
    expect(ok.state.receipts).toHaveLength(1);
    expect(ok.state.snapshots).toHaveLength(1);
    expect(ok.state.pointer?.sha).toBe(d.sha);
    // The source sha must be the delivery's sha: the snapshot is at the exact main sha, not a nearby one.
    const mismatch = processDelivery(
      emptySyncState(),
      {
        allowlist: ALLOW,
        delivery: d,
        source: { content: content(), sequence: 5, relation: 'descendant', sha: sha(6) },
        attemptId: 'a-2',
      },
      T0,
    );
    expect(codes(mismatch as Failure)).toEqual(['sha_mismatch']);
    const bad = processDelivery(
      emptySyncState(),
      { allowlist: ALLOW, delivery: d, source: { content: 5, sequence: 5, relation: 'descendant' }, attemptId: 'a-3' },
      T0,
    );
    expect(codes(bad as Failure)).toEqual(['invalid_content']);
  });

  it('never throws: hostile input is a typed denial and does not mutate the given state', () => {
    const s = seed(5);
    const before = JSON.stringify(s);
    const hostile = {
      get sha(): never {
        throw new Error('boom');
      },
    };
    for (const r of [
      ingestSnapshot(s, hostile as never, T1),
      advancePointer(s, hostile as never, T1),
      processDelivery(s, hostile as never, T1),
      repairSync(s, hostile as never, T1),
      acceptDelivery(hostile as never),
      verifySignature(hostile as never),
    ]) {
      expect(r.ok).toBe(false);
    }
    expect(JSON.stringify(s)).toBe(before);
  });
});

// Review fixes (security review of the WS-20 model): each block names the criterion it hardens.
describe('WS-T-20-01 hardening: payload, secret and signature strictness', () => {
  const signed = (raw: string) => ({
    secret: SECRET,
    deliveryId: 'd-1',
    event: 'push',
    signature: signOf(SECRET, raw),
    body: raw,
    allowlist: ALLOW,
  });
  it('denies a branch deletion, an all-zero after or before and a branch creation', () => {
    const zeros = '0'.repeat(40);
    expect(codes(acceptDelivery(signed(body(5, { deleted: true, after: zeros }))) as Failure)).toEqual([
      'event_not_supported',
    ]);
    expect(codes(acceptDelivery(signed(body(5, { after: zeros }))) as Failure)).toEqual(['invalid_sha']);
    expect(codes(acceptDelivery(signed(body(5, { before: zeros }))) as Failure)).toEqual(['invalid_sha']);
    expect(codes(acceptDelivery(signed(body(5, { created: true, before: zeros }))) as Failure)).toEqual([
      'event_not_supported',
    ]);
  });

  it('refuses a short secret: 1 and 31 characters are secret_weak, 32 is accepted', () => {
    const raw = body(5);
    for (const secret of ['x', 'y'.repeat(31)]) {
      const signature = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
      const r = verifySignature({ secret, body: raw, signature });
      expect(codes(r as Failure)).toEqual(['secret_weak']);
    }
    const ok = 'z'.repeat(MIN_SECRET_LENGTH);
    expect(MIN_SECRET_LENGTH).toBe(32);
    expect(verifySignature({ secret: ok, body: raw, signature: signOf(ok, raw) })).toEqual({ ok: true });
  });

  it('accepts only a lowercase hex signature: no lowercasing', () => {
    const raw = body(5);
    const lower = signOf(SECRET, raw);
    const upper = 'sha256=' + lower.slice('sha256='.length).toUpperCase();
    expect(upper).not.toBe(lower);
    expect(codes(verifySignature({ secret: SECRET, body: raw, signature: upper }) as Failure)).toEqual([
      'signature_malformed',
    ]);
  });

  it('verifies the raw bytes: a Buffer body works and a different byte sequence does not', () => {
    const raw = body(5);
    const bytes = Buffer.from(raw, 'utf8');
    const sig = signOf(SECRET, bytes);
    expect(sig).toBe(signOf(SECRET, raw));
    expect(verifySignature({ secret: SECRET, body: bytes, signature: sig })).toEqual({ ok: true });
    const r = acceptDelivery({ ...signed(raw), body: bytes, signature: sig });
    expect(must(r).delivery.sha).toBe(sha(5));
    expect(codes(verifySignature({ secret: SECRET, body: Buffer.from(raw + ' '), signature: sig }) as Failure)).toEqual(
      ['signature_invalid'],
    );
    const bad = Buffer.from([0xff, 0xfe, 0x7b]);
    expect(codes(acceptDelivery({ ...signed(''), body: bad, signature: signOf(SECRET, bad) }) as Failure)).toEqual([
      'invalid_delivery',
    ]);
  });
});

describe('WS-T-20-05 hardening: only items that say public are published', () => {
  const item = (extra: Record<string, unknown>) => ({ id: 'WS-09', title: 'T', ...extra });
  it('drops an item with no marker, a wrong-case key, a private or confidential flag, or any other value', () => {
    const variants = [
      item({}),
      item({ Visibility: 'private' }),
      item({ visibility: 'Public' }),
      item({ visibility: 'internal' }),
      item({ visibility: null }),
      item({ private: true }),
      item({ confidential: true }),
      item({ visibility: 'public', private: true }),
      item({ visibility: 'public', confidential: true }),
    ];
    for (const v of variants) {
      const p = must(projectPublic({ items: [v] }));
      expect(p.projection.items).toEqual([]);
      expect(p.droppedPrivateItems).toBe(1);
    }
    const kept = must(projectPublic({ items: [item({ visibility: 'public' })] }));
    expect(kept.projection.items).toEqual([{ id: 'WS-09', title: 'T' }]);
  });

  it('bounds the item count with a named limit', () => {
    const many = (n: number) => ({
      items: Array.from({ length: n }, (_, i) => ({ id: `i${i}`, title: 't', visibility: 'public' })),
    });
    expect(must(projectPublic(many(MAX_ITEMS))).projection.items).toHaveLength(MAX_ITEMS);
    expect(codes(projectPublic(many(MAX_ITEMS + 1)) as Failure)).toEqual(['invalid_content']);
  });
});

describe('WS-T-20-01 hardening: the repository is pinned and enforced on every entry point', () => {
  const forged = (repository: string) => ({
    deliveryId: 'forged-1',
    repository,
    sha: sha(8),
    before: sha(7),
    forced: false,
    bodyDigest: 'a'.repeat(64),
  });
  const src = { content: content(), sequence: 9, relation: 'descendant' as const };
  it('denies a hand-built delivery, repair or snapshot for a repository that is not allowlisted', () => {
    const s = seed(5);
    const evil = 'evil/other';
    expect(
      codes(
        processDelivery(s, { allowlist: ALLOW, delivery: forged(evil), source: src, attemptId: 'a' }, T1) as Failure,
      ),
    ).toEqual(['repository_not_allowed']);
    expect(
      codes(
        repairSync(
          s,
          { allowlist: ALLOW, repository: evil, head: { sha: sha(8), ...src }, attemptId: 'b' },
          T1,
        ) as Failure,
      ),
    ).toEqual(['repository_not_allowed']);
    expect(
      codes(
        ingestSnapshot(
          emptySyncState(),
          { allowlist: ALLOW, repository: evil, sha: sha(8), content: content() },
          T1,
        ) as Failure,
      ),
    ).toEqual(['repository_not_allowed']);
    expect(
      codes(ingestSnapshot(emptySyncState(), { repository: REPO, sha: sha(8), content: content() }, T1) as Failure),
    ).toEqual(['repository_not_allowed']);
    expect(s.pointer?.sha).toBe(sha(5));
  });

  it('denies another repository even when it is allowlisted, once one is pinned', () => {
    const s = seed(5);
    expect(s.repository).toBe(REPO);
    const both = [REPO, 'other-org/other-repo'];
    const other = 'other-org/other-repo';
    expect(
      codes(
        processDelivery(s, { allowlist: both, delivery: forged(other), source: src, attemptId: 'a' }, T1) as Failure,
      ),
    ).toEqual(['repository_mismatch']);
    expect(
      codes(
        repairSync(
          s,
          { allowlist: both, repository: other, head: { sha: sha(8), ...src }, attemptId: 'b' },
          T1,
        ) as Failure,
      ),
    ).toEqual(['repository_mismatch']);
    expect(
      codes(ingestSnapshot(s, { allowlist: both, repository: other, sha: sha(8), content: content() }, T1) as Failure),
    ).toEqual(['repository_mismatch']);
  });

  it('rejects a damaged state: a changed snapshot digest, a foreign snapshot or a bad receipt repository', () => {
    const s = seed(5);
    const snap = must({ ok: true as const, snap: s.snapshots[0] }).snap as NonNullable<(typeof s.snapshots)[number]>;
    const tampered = { ...s, snapshots: [{ ...snap, contentDigest: 'c'.repeat(64) }] };
    const foreign = { ...s, snapshots: [{ ...snap, repository: 'evil/other' }] };
    const receipt = {
      deliveryId: 'x',
      repository: 'no slash',
      sha: sha(1),
      bodyDigest: 'a'.repeat(64),
      receivedAt: T0,
    };
    const badReceipt = { ...s, receipts: [receipt] };
    for (const bad of [tampered, foreign, badReceipt]) {
      expect(codes(receiveDelivery(bad as never, must(delivery('d-1', 5)).delivery, T1) as Failure)).toEqual([
        'invalid_state',
      ]);
    }
  });

  it('treats a forced push claimed as a descendant as a force push that needs reconciliation', () => {
    const s = seed(5);
    const d = must(delivery('d-f', 8, { forced: true })).delivery;
    const r = must(processDelivery(s, { allowlist: ALLOW, delivery: d, source: src, attemptId: 'a-f' }, T1));
    expect(r.outcome).toBe('reconcile_required');
    expect(r.state.pointer).toEqual(s.pointer);
  });
});

describe('WS-T-OPS-01 hardening: verification time and attempt ids never go backwards or silently alias', () => {
  it('refuses a now before the last verification on every pointer path', () => {
    const s = seed(5);
    const earlier = '2026-12-15T09:00:00Z';
    const withMore = must(
      ingestSnapshot(s, { allowlist: ALLOW, repository: REPO, sha: sha(6), content: content() }, T0),
    ).state;
    for (const relation of ['descendant', 'same', 'ancestor', 'diverged'] as const) {
      const r = advancePointer(
        withMore,
        { sha: relation === 'same' ? sha(5) : sha(6), sequence: relation === 'same' ? 5 : 6, relation },
        earlier,
      );
      expect(codes(r as Failure)).toEqual(['clock_before_verification']);
    }
    expect(
      codes(reconcilePointer(withMore, { sha: sha(6), sequence: 1, approvedBy: 'o' }, earlier) as Failure),
    ).toEqual(['clock_before_verification']);
    const later = must(advancePointer(withMore, { sha: sha(6), sequence: 6, relation: 'descendant' }, T2)).state;
    expect(later.pointer?.verifiedAt).toBe(T2);
  });

  it('rejects an attempt id reused for another head, and a webhook attempt id replayed as a repair', () => {
    const s0 = seed(3);
    const head = (n: number) => ({ sha: sha(n), content: content(), sequence: n, relation: 'descendant' as const });
    const first = must(repairSync(s0, { allowlist: ALLOW, repository: REPO, head: head(4), attemptId: 'r-1' }, T1));
    const reused = repairSync(first.state, { allowlist: ALLOW, repository: REPO, head: head(5), attemptId: 'r-1' }, T2);
    expect(codes(reused as Failure)).toEqual(['attempt_id_in_use']);
    const d = must(delivery('d-w', 6)).delivery;
    const hook = must(
      processDelivery(
        first.state,
        {
          allowlist: ALLOW,
          delivery: d,
          source: { content: content(), sequence: 6, relation: 'descendant' },
          attemptId: 'w-1',
        },
        T2,
      ),
    );
    const aliased = repairSync(hook.state, { allowlist: ALLOW, repository: REPO, head: head(6), attemptId: 'w-1' }, T2);
    expect(codes(aliased as Failure)).toEqual(['attempt_id_in_use']);
  });

  it('rejects a calendar date that does not exist', () => {
    const d = must(delivery('d-1', 5)).delivery;
    for (const bad of ['2026-02-31T10:00:00Z', '2026-13-01T10:00:00Z', '2026-04-31T10:00:00Z']) {
      expect(codes(receiveDelivery(emptySyncState(), d, bad) as Failure)).toEqual(['invalid_input']);
    }
  });
});

// Re-review fixes: each test was written and seen to fail before the fix.
describe('WS-T-20-01 re-review: computeSignature, duplicate delivery, time and state strictness', () => {
  it('computeSignature never throws: it returns the signature or a typed denial, with the secret guards', () => {
    const raw = body(5);
    for (const secret of [undefined, null, '', 7, {}]) {
      expect(codes(computeSignature(secret as never, raw) as Failure)).toEqual(['secret_missing']);
    }
    expect(codes(computeSignature('y'.repeat(31), raw) as Failure)).toEqual(['secret_weak']);
    expect(codes(computeSignature(SECRET, 5 as never) as Failure)).toEqual(['invalid_input']);
    const ok = computeSignature('z'.repeat(MIN_SECRET_LENGTH), raw);
    expect(typeof ok === 'string' && /^sha256=[0-9a-f]{64}$/.test(ok)).toBe(true);
  });

  it('projectPublic rejects a repeated item id, as the migration does', () => {
    const dup = { items: [1, 2].map((n) => ({ id: 'WS-01', title: `t${n}`, visibility: 'public' })) };
    expect(codes(projectPublic(dup) as Failure)).toEqual(['invalid_content']);
    expect(
      codes(
        ingestSnapshot(
          emptySyncState(),
          { allowlist: ALLOW, repository: REPO, sha: sha(5), content: dup },
          T0,
        ) as Failure,
      ),
    ).toEqual(['invalid_content']);
  });

  it('projectPublic reads own properties only and drops any private or confidential key that is not strictly false', () => {
    const inherited = Object.create({ visibility: 'public' }) as Record<string, unknown>;
    inherited.id = 'a';
    inherited.title = 't';
    const base = { id: 'b', title: 't', visibility: 'public' };
    for (const bad of [
      inherited,
      { ...base, Private: 'yes' },
      { ...base, CONFIDENTIAL: 1 },
      { ...base, private: 'true' },
      { ...base, confidential: null },
    ]) {
      expect(must(projectPublic({ items: [bad] })).projection.items).toEqual([]);
    }
    for (const kept of [
      { ...base, private: false },
      { ...base, Confidential: false },
    ]) {
      expect(must(projectPublic({ items: [kept] })).projection.items).toEqual([{ id: 'b', title: 't' }]);
    }
  });

  it('receiveDelivery treats the same id and digest for another repository or sha as a conflict', () => {
    const d = must(delivery('d-1', 5)).delivery;
    const s = must(receiveDelivery(emptySyncState(), d, T0)).state;
    expect(codes(receiveDelivery(s, { ...d, sha: sha(6) }, T1) as Failure)).toEqual(['delivery_conflict']);
    expect(codes(receiveDelivery(s, { ...d, repository: 'other-org/other-repo' }, T1) as Failure)).toEqual([
      'delivery_conflict',
    ]);
    const src = { content: content(), sequence: 6, relation: 'descendant' as const };
    expect(
      codes(
        processDelivery(
          s,
          { allowlist: ALLOW, delivery: { ...d, sha: sha(6) }, source: src, attemptId: 'a' },
          T1,
        ) as Failure,
      ),
    ).toEqual(['delivery_conflict']);
  });

  it('isTime rejects hour 24', () => {
    const d = must(delivery('d-1', 5)).delivery;
    for (const bad of ['2026-12-15T24:00:00Z', '2026-12-15T24:30:00+02:00']) {
      expect(codes(receiveDelivery(emptySyncState(), d, bad) as Failure)).toEqual(['invalid_input']);
    }
  });

  it('isState rejects malformed reconciliations and repeated attempt or delivery ids', () => {
    const s = seed(5);
    const d = must(delivery('d-1', 5)).delivery;
    const withReceipt = must(receiveDelivery(s, d, T1)).state;
    const receipt = withReceipt.receipts[0];
    const attempt = { attemptId: 'a', kind: 'repair', outcome: 'stale', repository: REPO, sha: sha(5), at: T0 };
    const rec = { fromSha: sha(5), toSha: sha(6), fromEpoch: 1, toEpoch: 2, approvedBy: 'o', at: T0 };
    const bad = [
      { ...withReceipt, receipts: [receipt, receipt] },
      { ...s, attempts: [attempt, attempt] },
      { ...s, reconciliations: [{ ...rec, toEpoch: 3 }] },
      { ...s, reconciliations: [{ ...rec, toSha: 'x' }] },
      { ...s, reconciliations: [{ ...rec, approvedBy: '' }] },
      { ...s, reconciliations: [5] },
    ];
    for (const b of bad) expect(codes(receiveDelivery(b as never, d, T2) as Failure)).toEqual(['invalid_state']);
    expect(must(receiveDelivery({ ...s, reconciliations: [rec] } as never, d, T2)).replayed).toBe(false);
  });
});
