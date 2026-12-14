// DP-03: decision inbox, independent priority and notes, and the revision-pinned export (WS-10, WS-11, WS-13), with
// the full published dataset (WS-14-01). Private data here is synthetic and has no authority.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  outcomes,
  PlanningError,
  planningGateway,
  type PlanningGateway,
  type PlanningItem,
  type PlanningPatch,
  type PlanningSnapshot,
} from '../../docs/research/dashboard/app/src/planningGateway.ts';
import { planningCopy } from '../../docs/research/dashboard/app/src/planningCopy.ts';
import {
  buildPlanningExport,
  decisionInbox,
  exportCandidates,
  exportFailure,
  exportFileName,
  planningEvidence,
  queueOrder,
  serializePlanningExport,
} from '../../docs/research/dashboard/app/src/planningRecords.ts';
import { PlanningStore } from '../../docs/research/dashboard/app/src/planningStore.ts';
import { decodeSourceSnapshot, type SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import { indexWorkspace, workspaceSelection } from '../../docs/research/dashboard/app/src/workspaceList.ts';

type Item = SourceSnapshot['items'][number];
const revision = 'a'.repeat(40);
const item = (kind: string, sourceId: string, relationships: Item['relationships'] = []): Item => ({
  key: `${kind}:${sourceId}`,
  sourceId,
  kind,
  title: sourceId,
  raw: { id: sourceId },
  provenance: { sourceId, paths: ['docs/source.md'], revision, fingerprint: sourceId.length.toString(16).repeat(64) },
  verificationFlags: 0,
  relationships,
});
const queued = (order: string, key: string) => ({ order, key, fingerprint: 'c'.repeat(64), sourcePath: 'docs/q.md' });
const source: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  items: [
    item('decision', 'PA-001', [{ kind: 'affects', sourceId: 'PT-001', targetKey: 'task:PT-001', sourcePath: 'd.md' }]),
    item('decision', 'PA-002'),
    item('decision', 'PO-010'),
    item('task', 'PT-001'),
  ],
  // Stored out of order on purpose: the inbox follows queue position, numerically.
  queue: [queued('10', 'decision:PO-010'), queued('2', 'decision:PA-002'), queued('1', 'decision:PA-001')],
};
const confirmed = (key: string, values: Partial<PlanningItem> = {}): PlanningItem => ({
  key,
  revision: 1,
  priority: null,
  outcome: null,
  rationale: null,
  note: null,
  updatedAt: Date.UTC(2026, 11, 14, 9),
  ...values,
});
const snapshotOf = (rows: PlanningItem[], extra: Partial<PlanningSnapshot> = {}): PlanningSnapshot => ({
  revision,
  planningRevision: 7,
  asOf: Date.UTC(2026, 11, 14, 10),
  items: new Map(rows.map((row) => [row.key, row])),
  reconciliationKeys: new Set(),
  ...extra,
});

let published: SourceSnapshot;
let planOrder: string[];
beforeAll(() => {
  // Build the published data the same way the dashboard does; the output folder is not committed.
  const out = mkdtempSync(join(tmpdir(), 'ritm-dp03-data-'));
  execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
  const plan = JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as {
    meta: { head: string };
    sheet: { order: { order: string }[] };
  };
  published = decodeSourceSnapshot(JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8')), plan.meta.head);
  planOrder = plan.sheet.order.map(({ order }) => order);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DP-03 WS-10 decision inbox', () => {
  it('WS-T-10 WS-T-10-01 lists queued decisions in source queue order, numerically, whatever order they are stored in', () => {
    expect(decisionInbox(source).map(({ order, key }) => [order, key])).toEqual([
      ['1', 'decision:PA-001'],
      ['2', 'decision:PA-002'],
      ['10', 'decision:PO-010'],
    ]);
  });

  it('WS-T-10-01 WS-T-14-01 keeps the order of the full published decision queue', () => {
    const inbox = decisionInbox(published);
    expect(inbox.length).toBe(published.queue.length);
    expect(inbox.length).toBeGreaterThan(0);
    expect(inbox.map(({ order }) => order)).toEqual(planOrder);
  });

  it('WS-T-10-02 supports all four draft outcomes with a rationale and refuses any other outcome', async () => {
    expect([...outcomes]).toEqual(['approve', 'defer', 'reject', 'discuss']);
    for (const lang of ['ro', 'en'] as const) {
      for (const outcome of outcomes) expect(planningCopy[lang][outcome].trim()).not.toBe('');
    }
    const keys = outcomes.map((_, index) => `decision:PA-00${index + 1}`);
    const rows = outcomes.map((outcome, index) => ({
      ...confirmed(keys[index] ?? ''),
      outcome,
      rationale: `Why ${outcome}`,
      updatedAt: '2026-12-14T09:00:00Z',
    }));
    const rpc = vi.fn(async (): Promise<{ data: unknown; error: null; status: number }> => ({
      data: { revision, planningRevision: 4, asOf: '2026-12-14T10:00:00Z', items: rows, reconciliationKeys: [] },
      error: null,
      status: 200,
    }));
    const read = await planningGateway({ rpc } as never).read(revision, keys);
    expect(keys.map((key) => [read.items.get(key)?.outcome, read.items.get(key)?.rationale])).toEqual(
      outcomes.map((outcome) => [outcome, `Why ${outcome}`]),
    );
    rpc.mockResolvedValueOnce({
      data: {
        revision,
        planningRevision: 4,
        asOf: '2026-12-14T10:00:00Z',
        items: [{ ...rows[0], outcome: 'authorize' }],
        reconciliationKeys: [],
      },
      error: null,
      status: 200,
    });
    await expect(planningGateway({ rpc } as never).read(revision, keys)).rejects.toEqual(
      new PlanningError('unconfirmed'),
    );
  });

  it('WS-T-10-01 orders the Decisions page rows with the same numeric queue order', () => {
    const rows = [
      { order: '10', id: 'c' },
      { order: '2', id: 'b' },
      { order: '1', id: 'a' },
    ];
    expect(queueOrder(rows).map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(rows.map(({ id }) => id)).toEqual(['c', 'b', 'a']);
  });

  it('WS-T-10-03 shows only the server-confirmed state, never a default outcome', () => {
    const row = confirmed('decision:PA-002', { revision: 3, outcome: 'defer', rationale: 'Later' });
    const inbox = decisionInbox(source, snapshotOf([row]));
    expect(inbox.map(({ confirmed: value }) => value)).toEqual([null, row, null]);
    // Planning read for another source revision is not shown against this one.
    expect(decisionInbox(source, snapshotOf([row], { revision: 'b'.repeat(40) }))[1]?.confirmed).toBeNull();
  });

  it('WS-T-10-04 a confirmed Approve grants no readiness, authorization or approval evidence', () => {
    const approved = snapshotOf([
      confirmed('decision:PA-001', { outcome: 'approve', rationale: 'Go', priority: 'critical' }),
      confirmed('task:PT-001', { priority: 'high' }),
    ]);
    const evidence = planningEvidence(approved);
    for (const value of evidence.items.values()) {
      expect(Object.keys(value).sort()).toEqual(expect.arrayContaining(['updatedAt']));
      expect(value).not.toHaveProperty('readiness');
      expect(value).not.toHaveProperty('needsApproval');
    }
    const before = indexWorkspace(source);
    const after = indexWorkspace(source, evidence);
    expect(after.map((row) => row.readiness)).toEqual(before.map((row) => row.readiness));
    for (const row of after) {
      expect(row.readiness.state).not.toBe('ready');
      expect(row.readiness.reasons).toContainEqual({ label: 'authorization', verified: false });
      expect(row.facets.approval).toEqual([]);
    }
  });
});

describe('DP-03 WS-11 business priority and notes', () => {
  it('WS-T-11 WS-T-11-01 a business priority shows in the list and never changes decision or dependency order', () => {
    const decisionKeys = decisionInbox(published).map(({ key }) => key);
    const tasks = published.items.filter((entry) => entry.kind === 'task').map(({ key }) => key);
    // Inverse priorities: the last queued decision and the last task are critical, the first ones low.
    const inverse = new Map([
      [decisionKeys[0], 'low'],
      [decisionKeys.at(-1), 'critical'],
      [tasks[0], 'low'],
      [tasks.at(-1), 'critical'],
    ] as const);
    const rows = [...decisionKeys, ...tasks].map((key) => confirmed(key, { priority: inverse.get(key) ?? 'medium' }));
    const evidence = planningEvidence({ ...snapshotOf(rows), revision: published.revision });
    const plain = indexWorkspace(published);
    const prioritized = indexWorkspace(published, evidence);
    for (const query of ['kind=decision', 'kind=task']) {
      const order = (list: typeof plain) =>
        workspaceSelection(list, new URLSearchParams(query), 'en').rows.map((row) => row.item.key);
      expect(order(prioritized)).toEqual(order(plain));
    }
    const last = prioritized.find((row) => row.item.key === decisionKeys.at(-1));
    expect(last?.facets.priority).toEqual(['critical']);
    expect(last?.sort.queue).toBe(Math.max(...published.queue.map(({ order }) => Number(order))));
  });

  it('WS-T-11-02 a note saved in one session is confirmed and synchronized to a second session; a stale save conflicts', async () => {
    const key = 'decision:PA-001';
    let server = snapshotOf([]);
    const gateway: PlanningGateway = {
      read: vi.fn(async () => server),
      save: vi.fn(async (_source: string, _op: string, target: string, expected: number, patch: PlanningPatch) => {
        const current = server.items.get(target);
        if ((current?.revision ?? 0) !== expected) throw new PlanningError('stale_revision');
        const next = { ...confirmed(target), ...current, ...patch, revision: expected + 1 } as PlanningItem;
        server = snapshotOf([...server.items.values()].filter((row) => row.key !== target).concat(next), {
          planningRevision: server.planningRevision + 1,
        });
      }),
      reconcile: vi.fn(),
      preview: vi.fn(),
      import: vi.fn(),
    };
    const scope = { subject: 'synthetic-owner', revision, keys: [key] };
    const first = new PlanningStore(gateway);
    const second = new PlanningStore(gateway);
    first.setScope(scope);
    second.setScope(scope);
    await vi.waitFor(() => expect(second.getSnapshot().phase).toBe('ready'));
    await vi.waitFor(() => expect(first.getSnapshot().phase).toBe('ready'));

    expect(await first.save(key, { note: 'Synthetic private note' })).toBe(true);
    expect(first.getSnapshot().snapshot?.items.get(key)?.note).toBe('Synthetic private note');
    expect(second.getSnapshot().snapshot?.items.get(key)).toBeUndefined();
    await second.refresh();
    expect(second.getSnapshot().snapshot?.items.get(key)?.note).toBe('Synthetic private note');

    // A save from a session that has not seen the newer revision is an explicit conflict, not an overwrite.
    expect(await second.save(key, { note: 'Older view' }, 0)).toBe(false);
    expect(second.getSnapshot().issue).toBe('stale_revision');
    expect(server.items.get(key)?.note).toBe('Synthetic private note');
  });
});

describe('DP-03 WS-13 revision-pinned export', () => {
  const rows = [
    confirmed('decision:PA-002', { revision: 4, outcome: 'reject', rationale: 'Too costly', note: 'private-note-1' }),
    confirmed('decision:PA-001', { revision: 2, outcome: 'approve', rationale: 'Needed', priority: 'high' }),
    confirmed('task:PT-001', { revision: 1, priority: 'low', note: 'private-note-2' }),
  ];

  it('WS-T-13 WS-T-13-01 WS-T-EXPORT-01 pins the exact source SHA and stable keys, independent of read order', () => {
    const value = buildPlanningExport(source, snapshotOf(rows));
    expect(value.sourceSha).toBe(revision);
    expect(value.planningRevision).toBe(7);
    expect(value.records.map((record) => [record.key, record.sourceId, record.kind, record.queueOrder])).toEqual([
      ['decision:PA-001', 'PA-001', 'decision', '1'],
      ['decision:PA-002', 'PA-002', 'decision', '2'],
      ['task:PT-001', 'PT-001', 'task', null],
    ]);
    expect(value.records[0]?.sourceFingerprint).toBe(source.items[0]?.provenance.fingerprint);
    const reversed = buildPlanningExport(source, snapshotOf([...rows].reverse()));
    expect(serializePlanningExport(reversed)).toBe(serializePlanningExport(value));
    expect(exportFileName(value)).toBe(`ritm-planning-${revision.slice(0, 12)}-r7.json`);
    expect(() => buildPlanningExport(source, snapshotOf(rows, { revision: 'b'.repeat(40) }))).toThrow(
      new PlanningError('stale_source'),
    );
  });

  it('WS-T-13-02 WS-T-EXPORT-01 carries rationale, outcome, confirmed revision and governance metadata', () => {
    const value = buildPlanningExport(source, snapshotOf(rows));
    expect(value).toMatchObject({
      format: 'ritm-workspace-planning-export',
      formatVersion: 1,
      confirmedAsOf: '2026-12-14T10:00:00.000Z',
      governance: { state: 'owner-confirmed', repositoryRecorded: false, grantsAuthorization: false },
    });
    expect(value.records[0]).toEqual({
      key: 'decision:PA-001',
      sourceId: 'PA-001',
      kind: 'decision',
      sourceFingerprint: source.items[0]?.provenance.fingerprint,
      queueOrder: '1',
      revision: 2,
      confirmedAt: '2026-12-14T09:00:00.000Z',
      priority: 'high',
      outcome: 'approve',
      rationale: 'Needed',
      governance: 'owner-confirmed',
    });
  });

  it('WS-T-13-03 WS-T-EXPORT-01 exports only confirmed records, without private notes or records awaiting reconciliation', () => {
    const value = buildPlanningExport(source, snapshotOf(rows, { reconciliationKeys: new Set(['decision:PO-010']) }));
    const text = serializePlanningExport(value);
    expect(value.records.map(({ key }) => key)).not.toContain('decision:PO-010');
    expect(value.records).toHaveLength(3);
    expect(text).not.toContain('private-note');
    expect(text).not.toMatch(/"note"/);
    const chosen = buildPlanningExport(source, snapshotOf(rows), ['decision:PA-002', 'decision:PO-010']);
    expect(chosen.records.map(({ key }) => key)).toEqual(['decision:PA-002']);
    expect(() => buildPlanningExport(source, snapshotOf(rows), ['decision:PA-999'])).toThrow(
      new PlanningError('invalid_request'),
    );
  });

  it('WS-T-13 WS-T-13-01 WS-T-13-03 exports only the selected keys: a deselected record is absent (owner decision 2026-12-14)', () => {
    const snapshot = snapshotOf(rows, { reconciliationKeys: new Set(['task:PT-001']) });
    // Selectable: confirmed records of this source revision that do not wait on reconciliation, in source order.
    expect(exportCandidates(source, snapshot)).toEqual(['decision:PA-001', 'decision:PA-002']);
    expect(exportCandidates(source, snapshotOf(rows, { revision: 'b'.repeat(40) }))).toEqual([]);
    const value = buildPlanningExport(source, snapshot, ['decision:PA-002']);
    expect(value.records.map(({ key }) => key)).toEqual(['decision:PA-002']);
    expect(value).toMatchObject({ sourceSha: revision, formatVersion: 1 });
    expect(serializePlanningExport(value)).not.toContain('decision:PA-001');
    // Nothing selected is refused rather than producing an empty file.
    expect(() => buildPlanningExport(source, snapshot, [])).toThrow(new PlanningError('invalid_request'));
  });

  it('WS-T-13 maps each export refusal to its own message', () => {
    expect(exportFailure(new PlanningError('stale_source'))).toBe('exportStale');
    expect(exportFailure(new PlanningError('invalid_request'))).toBe('exportInvalid');
    expect(exportFailure(new Error('other'))).toBe('exportFailed');
    for (const lang of ['ro', 'en'] as const) {
      const texts = (['exportStale', 'exportInvalid', 'exportFailed'] as const).map((key) => planningCopy[lang][key]);
      expect(new Set(texts).size).toBe(3);
      expect(texts).not.toContain(planningCopy[lang].stale_source);
    }
  });

  it('WS-T-13-04 WS-T-EXPORT-01 builds the export without any request or repository write', () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    vi.stubGlobal('XMLHttpRequest', vi.fn());
    const value = buildPlanningExport(source, snapshotOf(rows));
    serializePlanningExport(value);
    expect(fetch).not.toHaveBeenCalled();
    const module = readFileSync('docs/research/dashboard/app/src/planningRecords.ts', 'utf8');
    expect(module).not.toMatch(/\bfetch\b|network\.ts|github\.com|XMLHttpRequest|sendBeacon/);
  });

  it('WS-T-14-01 exports and indexes every record of the full published dataset', () => {
    const rowsForAll = published.items.map((entry, index) =>
      confirmed(entry.key, { revision: index + 1, priority: 'medium' }),
    );
    const value = buildPlanningExport(published, { ...snapshotOf(rowsForAll), revision: published.revision });
    expect(value.records).toHaveLength(published.items.length);
    expect(new Set(value.records.map(({ key }) => key)).size).toBe(published.items.length);
    expect(value.records.filter(({ queueOrder }) => queueOrder !== null)).toHaveLength(published.queue.length);
    const rows = indexWorkspace(
      published,
      planningEvidence({ ...snapshotOf(rowsForAll), revision: published.revision }),
    );
    expect(rows.every((row) => row.facets.priority[0] === 'medium')).toBe(true);
  });
});

describe('DP-03 private planning text', () => {
  it('WS-T-UI-01 labels every planning key in Romanian and English', () => {
    expect(Object.keys(planningCopy.ro).sort()).toEqual(Object.keys(planningCopy.en).sort());
    expect(Object.keys(planningCopy.ro.reasons).sort()).toEqual(Object.keys(planningCopy.en.reasons).sort());
    for (const lang of ['ro', 'en'] as const) {
      for (const value of Object.values(planningCopy[lang])) {
        if (typeof value === 'string') expect(value.trim()).not.toBe('');
      }
    }
  });
});
