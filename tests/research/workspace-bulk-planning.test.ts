// WS-16 bulk planning operations (WS-T-16, WS-T-16-01 to WS-T-16-04, unit and integration half): the pure selection
// and eligibility logic, and the shared planning store running a bulk change through the real planning gateway against
// the in-memory planning backend (tests/research/planning-backend.ts). The jsdom half is
// tests/ui/dashboard/workspace-bulk-planning.test.tsx; the browser half is
// docs/research/dashboard/e2e/bulk-planning.spec.ts (written, not run: G-124).
import { describe, expect, it } from 'vitest';
import {
  bulkEligibility,
  bulkExportKeys,
  bulkPatch,
  bulkPriorities,
  bulkStatus,
  bulkSummary,
  hiddenSelection,
  visibleKeys,
} from '../../docs/research/dashboard/app/src/bulkPlanning.ts';
import { planningGateway, type PlanningSnapshot } from '../../docs/research/dashboard/app/src/planningGateway.ts';
import { buildPlanningExport } from '../../docs/research/dashboard/app/src/planningRecords.ts';
import { PlanningStore } from '../../docs/research/dashboard/app/src/planningStore.ts';
import type { SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import {
  indexWorkspace,
  workspaceGroups,
  workspaceSelection,
} from '../../docs/research/dashboard/app/src/workspaceList.ts';
import { planningBackend } from './planning-backend.ts';

const revision = 'a'.repeat(40);

function item(kind: string, sourceId: string, parent?: string) {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: `Title ${sourceId}`,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: parent
      ? [{ kind: 'part-of', sourceId: parent.split(':')[1] ?? '', targetKey: parent, sourcePath: 'docs/source.md' }]
      : [],
  };
}

const source: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  items: [
    item('decision', 'PA-001'),
    item('decision', 'PA-002'),
    item('decision', 'PA-003'),
    item('proposal', 'PF-001'),
    item('task', 'PT-001', 'proposal:PF-001'),
  ],
  queue: [],
} as unknown as SourceSnapshot;
const keys = source.items.map(({ key }) => key);
const [a, b, c, proposal, task] = keys as [string, string, string, string, string];

function connect(online = { value: true }) {
  const backend = planningBackend(revision, keys);
  const store = new PlanningStore(planningGateway({ rpc: backend.rpc } as never), () => online.value);
  return { backend, store, online };
}
async function ready(store: PlanningStore) {
  store.setScope({ subject: 'synthetic-owner', revision, keys });
  await expect.poll(() => store.getSnapshot().phase).toBe('ready');
}

describe('WS-16 bulk planning operations', () => {
  it('WS-T-16-01 bulk priority only for authorized records: priority alone, skipped records named, clear is unassigned', async () => {
    expect(bulkPriorities).toEqual(['critical', 'high', 'medium', 'low', 'unassigned']);
    expect(bulkPatch('high')).toEqual({ priority: 'high' });
    expect(bulkPatch('unassigned')).toEqual({ priority: null });

    const { backend, store } = connect();
    backend.seed({ key: a, priority: 'low', outcome: 'approve', rationale: 'Why', note: 'Private note' });
    backend.seed({ key: b, priority: 'critical', outcome: null, rationale: null, note: 'Keep me' });
    backend.reconciliation.add(c);
    await ready(store);

    expect(await store.bulkPriority([a, task, c, 'task:PT-404'], 'high')).toBe(true);
    // Only the editable records were sent, one receipt-backed command each, each with a fresh operation id.
    expect(backend.mutations().map((call) => call.args.p_key)).toEqual([a, task]);
    for (const { args } of backend.mutations()) expect(Object.keys(args.p_patch as object)).toEqual(['priority']);
    expect(new Set(backend.mutations().map((call) => call.args.p_operation_id)).size).toBe(2);
    expect(store.getSnapshot().bulk?.skipped).toEqual([
      { key: c, reason: 'awaiting_reconciliation' },
      { key: 'task:PT-404', reason: 'unknown_key' },
    ]);
    // D-WS-30: outcome, rationale and the private note stay as they were.
    expect(backend.rows.get(a)).toMatchObject({
      priority: 'high',
      outcome: 'approve',
      rationale: 'Why',
      note: 'Private note',
    });
    expect(store.getSnapshot().snapshot?.items.get(task)?.priority).toBe('high');

    // "Clear" sets priority to unassigned and touches nothing else.
    expect(await store.bulkPriority([a, b], 'unassigned')).toBe(true);
    expect(backend.rows.get(a)).toMatchObject({ priority: null, outcome: 'approve', note: 'Private note' });
    expect(backend.rows.get(b)).toMatchObject({ priority: null, note: 'Keep me' });
    expect(store.getSnapshot().bulk?.results.map((result) => result.status)).toEqual(['confirmed', 'confirmed']);

    // A snapshot of another source revision makes nothing eligible.
    const stale: PlanningSnapshot = {
      revision: 'f'.repeat(40),
      planningRevision: 0,
      asOf: 0,
      items: new Map(),
      reconciliationKeys: new Set(),
    };
    expect(bulkEligibility([a], keys, stale, revision)).toEqual({
      eligible: [],
      skipped: [{ key: a, reason: 'stale_source' }],
    });

    // A session the server denies never reports success (the per-record failed result is checked in WS-T-16-03).
    backend.state.owner = false;
    expect(await store.bulkPriority([a], 'low')).toBe(false);
  });

  it('WS-T-16-02 hidden selection disclosed: records outside the filters and inside collapsed task groups', () => {
    const rows = indexWorkspace(source);
    const all = workspaceSelection(rows, new URLSearchParams(), 'en').rows;
    const groups = [...workspaceGroups(all, undefined).values()];
    // The task sits under its proposal; until that group is expanded it is not visible.
    expect(visibleKeys(groups, new Set())).toEqual(new Set([a, b, c, proposal]));
    expect(visibleKeys(groups, new Set([proposal]))).toEqual(new Set(keys));
    expect(hiddenSelection(keys, all, visibleKeys(groups, new Set()))).toEqual({
      filtered: [],
      collapsed: [task],
      collapsedParents: [proposal],
    });

    // Filtering to decisions hides the selected proposal and task from the list.
    const decisions = workspaceSelection(rows, new URLSearchParams('kind=decision'), 'en').rows;
    const shown = visibleKeys([...workspaceGroups(decisions, undefined).values()], new Set([proposal]));
    expect(hiddenSelection([a, proposal, task], decisions, shown)).toEqual({
      filtered: [proposal, task],
      collapsed: [],
      collapsedParents: [],
    });
    // Grouped by kind, the task no longer shares a group with its proposal, so it is shown on its own.
    const byKind = [...workspaceGroups(all, 'kind').values()];
    expect(visibleKeys(byKind, new Set()).has(task)).toBe(true);
  });

  it('WS-T-16-03 per-record conflicts reported: conflict with the latest value, failed, unconfirmed and same-operation retry', async () => {
    const { backend, store, online } = connect();
    backend.seed({ key: a, priority: 'low', outcome: null, rationale: null, note: null });
    await ready(store);
    // Another session changes a after this client read it.
    backend.seed({ key: a, priority: 'critical', outcome: null, rationale: null, note: null });
    backend.state.dropAnswer.add(b);
    backend.state.networkError.add(task);

    expect(await store.bulkPriority([a, b, proposal, task], 'medium')).toBe(false);
    const results = store.getSnapshot().bulk?.results ?? [];
    expect(results).toEqual([
      { key: a, status: 'conflict', issue: 'stale_revision', latest: 'critical' },
      { key: b, status: 'unconfirmed', issue: 'unconfirmed' },
      { key: proposal, status: 'confirmed' },
      { key: task, status: 'unconfirmed', issue: 'unconfirmed' },
    ]);
    expect(bulkSummary(results)).toEqual({ confirmed: 1, conflict: 1, failed: 0, unconfirmed: 2 });
    // No silent success: the conflicting record keeps the other session's value.
    expect(backend.rows.get(a)?.priority).toBe('critical');
    expect(bulkStatus('invalid_request')).toBe('failed');
    expect(bulkStatus('denied')).toBe('failed');
    expect(bulkStatus('operation_conflict')).toBe('failed');

    // Offline refuses the retry before anything is sent.
    const sent = backend.mutations().length;
    online.value = false;
    expect(await store.retryBulk()).toBe(false);
    expect(store.getSnapshot().bulk?.refused).toBe('offline');
    expect(backend.mutations().length).toBe(sent);

    // The retry repeats only the unconfirmed commands with their original operation ids and base revisions.
    online.value = true;
    const first = new Map(backend.mutations().map((call) => [call.args.p_key, call.args]));
    expect(await store.retryBulk()).toBe(false);
    const retried = backend.mutations().slice(sent);
    expect(retried.map((call) => call.args.p_key)).toEqual([b, task]);
    for (const { args } of retried) expect(args).toEqual(first.get(args.p_key));
    expect(store.getSnapshot().bulk?.results.map((result) => [result.key, result.status])).toEqual([
      [a, 'conflict'],
      [b, 'confirmed'],
      [proposal, 'confirmed'],
      [task, 'confirmed'],
    ]);
    // b was applied once: the replay returned the stored receipt instead of a second revision.
    expect(backend.rows.get(b)?.revision).toBe(3);
    expect(store.getSnapshot().bulk?.refused).toBeUndefined();

    // A failed command is reported as failed with its reason.
    backend.state.owner = false;
    expect(await store.bulkPriority([b], 'low')).toBe(false);
    expect(store.getSnapshot().bulk?.results).toEqual([{ key: b, status: 'failed', issue: 'denied' }]);
  });

  it('WS-T-16-03 offline refuses a bulk change before anything is sent', async () => {
    const { backend, store, online } = connect();
    await ready(store);
    online.value = false;
    expect(await store.bulkPriority([a, b], 'high')).toBe(false);
    expect(store.getSnapshot().bulk).toMatchObject({ refused: 'offline', results: [] });
    expect(backend.mutations()).toEqual([]);
  });

  it('WS-T-16-04 selected records export correctly: only selected server-confirmed records, through the WS-13 export', async () => {
    const { backend, store } = connect();
    backend.seed({ key: a, priority: 'high', outcome: 'approve', rationale: 'Why', note: 'Private' });
    backend.seed({ key: b, priority: 'low', outcome: null, rationale: null, note: null });
    backend.seed({ key: c, priority: 'low', outcome: null, rationale: null, note: null });
    backend.reconciliation.add(c);
    await ready(store);
    const snapshot = store.getSnapshot().snapshot as PlanningSnapshot;
    // task has no confirmed record and c waits on reconciliation: neither can be exported.
    const selected = new Set([task, c, a]);
    expect(bulkExportKeys(selected, source, snapshot)).toEqual([a]);
    const file = buildPlanningExport(source, snapshot, bulkExportKeys(selected, source, snapshot));
    expect(file.records.map((record) => record.key)).toEqual([a]);
    expect(file.records[0]).toMatchObject({ priority: 'high', outcome: 'approve', rationale: 'Why' });
    expect(JSON.stringify(file)).not.toContain('Private');
    expect(bulkExportKeys(new Set([task]), source, snapshot)).toEqual([]);
  });

  it('WS-T-16 a bulk change needs a ready owner session; the run never starts without one', async () => {
    const { backend, store } = connect();
    expect(await store.bulkPriority([a], 'high')).toBe(false);
    await ready(store);
    expect(await store.bulkPriority([], 'high')).toBe(false);
    expect(store.getSnapshot().bulk).toMatchObject({ results: [], skipped: [] });
    store.clearBulk();
    expect(store.getSnapshot().bulk).toBeUndefined();
    store.setScope();
    expect(await store.bulkPriority([a], 'high')).toBe(false);
    expect(backend.mutations()).toEqual([]);
  });
});
