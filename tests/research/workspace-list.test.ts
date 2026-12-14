import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import {
  indexWorkspace,
  workspaceGroups,
  workspaceReadiness,
  workspaceSelection,
} from '../../docs/research/dashboard/app/src/workspaceList.ts';

type Item = SourceSnapshot['items'][number];
const revision = 'a'.repeat(40);
function item(kind: string, sourceId: string, raw: Item['raw'], relationships: Item['relationships'] = []): Item {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: typeof raw.title === 'string' ? raw.title : null,
    raw,
    provenance: { sourceId, paths: ['docs/source.md'], revision, fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships,
  };
}
const link = (kind: string, sourceId: string, targetKey: string): Item['relationships'][number] => ({
  kind,
  sourceId,
  targetKey,
  sourcePath: 'docs/source.md',
});
const rows = indexWorkspace({
  schemaVersion: 1,
  revision,
  queue: [],
  items: [
    item('proposal', 'PF-001', { domain: 'food', effort: 2, scopeClass: 'selected', title: 'Alimentație' }),
    item('proposal', 'PF-002', { domain: 'strength', effort: 10, scopeClass: 'selected', title: 'Strength' }),
    item('proposal', 'PF-003', { domain: 'none fits', effort: 10, scopeClass: 'not selected', title: 'Other' }),
    item('task', 'PT-001', { milestone: 'PM-01' }, [link('part-of', 'PF-001', 'proposal:PF-001')]),
    item('task', 'PT-002', { milestone: 'PM-02' }, [
      link('part-of', 'PF-002', 'proposal:PF-002'),
      link('hard', 'PT-001', 'task:PT-001'),
      link('conditional', 'PF-001', 'proposal:PF-001'),
    ]),
    item('risk', 'PRK-001', { title: 'Risk' }),
    item('milestone', 'PM-01', {}, [link('contains', 'PF-001', 'proposal:PF-001')]),
  ],
});
const select = (query: string) => workspaceSelection(rows, new URLSearchParams(query), 'en');
const ids = (result: typeof rows) => result.map((row) => row.item.sourceId);

describe('DP-02 public Workspace list', () => {
  it('WS-T-07 keeps a single row per identity and assigns task parents and validated domains', () => {
    expect(new Set(ids(rows)).size).toBe(rows.length);
    expect(rows.find(({ item }) => item.sourceId === 'PT-001')).toMatchObject({
      parent: 'proposal:PF-001',
      facets: { domain: ['food'], milestone: ['PM-01'] },
    });
    expect(ids(workspaceGroups(rows, 'domain').get('unknown') ?? [])).toContain('PF-003');
  });

  it('WS-T-08-01 applies OR within each facet and AND across facets', () => {
    expect(ids(select('kind=proposal&kind=task&domain=food&domain=strength&scope=selected').rows)).toEqual([
      'PF-001',
      'PF-002',
      'PT-001',
      'PT-002',
    ]);
    expect(ids(select('q=alimentatie').rows)).toEqual(['PF-001']);
  });

  it('WS-T-08-01 searches source values, not JSON keys or punctuation', () => {
    expect(ids(select('q=scopeclass').rows)).toEqual([]);
    expect(ids(select('q=%22').rows)).toEqual([]);
    expect(ids(select('q=PM-02').rows)).toEqual(['PT-002']);
  });

  it('WS-T-08-02 and WS-T-08-03 restore URL selections and report suspended facets', () => {
    const result = select('kind=risk&scope=selected');
    expect(result.suspended).toEqual(['scope']);
    expect(ids(result.rows)).toEqual(['PRK-001']);
    expect(ids(select('kind=proposal&scope=selected').rows)).toEqual(['PF-001', 'PF-002']);
  });

  it('WS-T-08-04 applies stable multi-sort, keeping unknown effort last even descending', () => {
    expect(ids(select('kind=proposal&kind=task&sort=effort:desc&sort=id:desc').rows)).toEqual([
      'PF-003',
      'PF-002',
      'PF-001',
      'PT-002',
      'PT-001',
    ]);
    expect(ids(select('kind=task').rows)).toEqual(['PT-001', 'PT-002']);
  });

  it('WS-T-12 keeps source edge types and reports readiness as unknown', () => {
    expect(ids(select('dependencies=conditional').rows)).toEqual(['PT-002']);
    expect(ids(select('dependencies=hard').rows)).toEqual(['PT-002']);
    expect(select('readiness=unknown').rows).toHaveLength(rows.length);
    expect(select('readiness=ready').rows).toEqual([]);
  });

  it('WS-T-12-03 retains every known and unknown prerequisite reason', () => {
    const task = rows.find((row) => row.item.sourceId === 'PT-002')?.item;
    if (!task) throw new Error('missing task fixture');
    const result = workspaceReadiness(task, {
      authorization: false,
      decisionsResolved: true,
      completionMapped: true,
      stopConditionsCleared: true,
      prerequisites: { 'task:PT-001': false },
    });
    expect(result).toEqual({
      state: 'blocked',
      reasons: [
        { label: 'authorization', verified: true },
        { label: 'hard', id: 'PT-001', verified: true },
        { label: 'conditional', id: 'PF-001', verified: false },
      ],
    });
  });
});

describe('DP-02 evidence-dependent quick views', () => {
  const snapshot: SourceSnapshot = {
    schemaVersion: 1,
    revision,
    items: rows.map((row) => row.item),
    queue: [],
  };
  const day = 24 * 60 * 60 * 1000;
  const asOf = Date.UTC(2026, 11, 13);
  const evidence: import('../../docs/research/dashboard/app/src/workspaceList.ts').WorkspaceEvidence = {
    revision,
    asOf,
    items: new Map([
      ['proposal:PF-001', { needsApproval: true, priority: 'critical', updatedAt: asOf - 7 * day }],
      ['proposal:PF-002', { needsApproval: false, priority: 'medium', updatedAt: asOf - 8 * day }],
      ['proposal:PF-003', { updatedAt: asOf + day }],
      ['task:PT-001', { priority: 'high', readiness: { authorization: false }, updatedAt: asOf }],
    ]),
  };
  const query = (params: string, input = evidence) =>
    workspaceSelection(indexWorkspace(snapshot, input), new URLSearchParams(params), 'en');

  it('uses explicit approval, priority and verified blockers and reports partial evidence', () => {
    expect(ids(query('approval=required').rows)).toEqual(['PF-001']);
    expect(ids(query('priority=critical&priority=high').rows)).toEqual(['PF-001', 'PT-001']);
    const blocked = query('readiness=blocked');
    expect(ids(blocked.rows)).toEqual(['PT-001']);
    expect(blocked.rows[0]?.readiness.reasons).toContainEqual({ label: 'authorization', verified: true });
    expect(blocked.missingEvidence).toEqual([{ dimension: 'readiness', partial: true }]);
  });

  it('uses a bounded update window and sorts confirmed updates newest first', () => {
    expect(ids(query('activity=recent&sort=updated:desc').rows)).toEqual(['PT-001', 'PF-001']);
    expect(ids(query('activity=older').rows)).toEqual(['PF-002']);
    expect(ids(query('activity=unknown').rows)).toContain('PF-003');
  });

  it('distinguishes confirmed empty, unknown and stale evidence', () => {
    const confirmedEmpty = query('q=PF-002&priority=high');
    expect(confirmedEmpty.rows).toEqual([]);
    expect(confirmedEmpty.missingEvidence).toEqual([]);
    const stale = query('priority=high', { ...evidence, revision: 'c'.repeat(40) });
    expect(stale.rows).toEqual([]);
    expect(stale.missingEvidence).toEqual([{ dimension: 'priority', partial: false }]);
    expect(query('priority=unknown', { ...evidence, revision: 'c'.repeat(40) }).rows).toHaveLength(rows.length);
  });

  it('reads a never-saved priority as unassigned when the evidence covers every priority (no default assigned)', () => {
    const complete = { ...evidence, priorityComplete: { unknown: new Set(['proposal:PF-003']) } };
    expect(ids(query('priority=unassigned', complete).rows)).toEqual(
      ids(query('').rows).filter((id) => !['PF-001', 'PF-002', 'PF-003', 'PT-001'].includes(id)),
    );
    expect(ids(query('priority=unknown', complete).rows)).toEqual(['PF-003']);
    expect(query('priority=high', complete).missingEvidence).toEqual([{ dimension: 'priority', partial: true }]);
    const settled = { ...evidence, priorityComplete: { unknown: new Set<string>() } };
    expect(query('priority=high', settled).missingEvidence).toEqual([]);
    expect(query('priority=high').missingEvidence).toEqual([{ dimension: 'priority', partial: true }]);
  });
});

describe('DP-02 decision impact', () => {
  const proposal = (id: string) => link('affects', id, `proposal:${id}`);
  const decision = (id: string, edges: Item['relationships']) => item('decision', id, {}, edges);
  const decisions = indexWorkspace({
    schemaVersion: 1,
    revision,
    items: [
      ...rows.map((row) => row.item),
      decision('PA-001', [proposal('PF-001')]),
      decision('PA-002', [proposal('PF-001'), proposal('PF-001'), proposal('PF-002')]),
      decision('PA-003', [{ ...proposal('PF-099'), targetKey: null }, link('soft', 'PF-001', 'proposal:PF-001')]),
      decision('PA-004', []),
    ],
    queue: [{ order: '1', key: 'decision:PA-004', fingerprint: 'b'.repeat(64), sourcePath: 'docs/source.md' }],
  });
  const query = (params: string) => workspaceSelection(decisions, new URLSearchParams(params), 'en');

  it('uses queue order, then distinct resolved impact, then ID with unknown last', () => {
    expect(ids(query('kind=decision').rows)).toEqual(['PA-004', 'PA-002', 'PA-001', 'PA-003']);
    expect(ids(query('kind=decision&sort=impact:asc').rows)).toEqual(['PA-001', 'PA-002', 'PA-003', 'PA-004']);
    expect(ids(query('kind=decision&impact=multiple&sort=impact:desc').rows)).toEqual(['PA-002']);
    expect(decisions.find((row) => row.item.sourceId === 'PA-002')?.sort.impact).toBe(2);
  });
});

describe('DP-02 acceptance closure', () => {
  it('WS-T-07-01 counts each identity once and keeps the hierarchy and order whatever the source order', () => {
    const items = rows.map((row) => row.item);
    const reversed = indexWorkspace({ schemaVersion: 1, revision, queue: [], items: [...items].reverse() });
    const parents = (list: typeof rows) => Object.fromEntries(list.map((row) => [row.item.key, row.parent]));
    expect(parents(reversed)).toEqual(parents(rows));
    expect(ids(workspaceSelection(reversed, new URLSearchParams(''), 'en').rows)).toEqual(ids(select('').rows));
    // A duplicated identity is rejected by the snapshot decoder (WS-T-01), so each key is one row.
    expect(select('').rows).toHaveLength(new Set(items.map((item) => item.key)).size);
  });

  it('WS-T-07-02 groups by validated domain only and leaves capability unclassified (no approved mapping)', () => {
    expect(rows.find(({ item }) => item.sourceId === 'PF-003')?.facets.domain).toEqual([]);
    expect(rows.every((row) => row.facets.capability.length === 0)).toBe(true);
    const groups = workspaceGroups(select('kind=proposal&kind=task').rows, 'capability');
    expect([...groups.keys()]).toEqual(['unknown']);
    expect(ids(groups.get('unknown') ?? [])).toEqual(['PF-001', 'PF-002', 'PF-003', 'PT-001', 'PT-002']);
  });

  it('WS-T-07-03 expands a proposal to its tasks without dropping their own relationships', () => {
    const tasks = rows.filter((row) => row.parent === 'proposal:PF-002');
    expect(ids(tasks)).toEqual(['PT-002']);
    expect(tasks[0]?.item.relationships.map((edge) => edge.kind)).toEqual(['part-of', 'hard', 'conditional']);
    expect(tasks[0]?.facets.domain).toEqual(['strength']);
  });

  it('WS-T-07-04 keeps unclassified records in the list and in their own group', () => {
    expect(ids(select('domain=unknown').rows)).toContain('PF-003');
    expect(ids(select('').rows)).toEqual(expect.arrayContaining(['PF-003', 'PRK-001']));
  });

  it('WS-T-FILTER-01 and WS-T-08-05 (counts; the Reset button is in the DP-02 smoke) combine facets and count matches', () => {
    const narrowed = select('kind=proposal&domain=food&domain=unknown&sort=id:desc');
    expect(ids(narrowed.rows)).toEqual(['PF-003', 'PF-001']);
    expect(select('').rows).toHaveLength(rows.length);
    expect(select('kind=proposal').rows).toHaveLength(3);
    expect(select('kind=proposal&domain=food').rows).toHaveLength(1);
  });

  it('WS-T-12-01 links each record to its source milestone', () => {
    expect(ids(select('milestone=PM-01').rows)).toEqual(['PM-01', 'PT-001']);
    expect(ids(select('milestone=PM-02').rows)).toEqual(['PT-002']);
  });

  it('WS-T-12-01 resolves every milestone reference in the published dataset to one of its ten milestones', () => {
    // Build the published data the same way the dashboard does; the output folder is not committed.
    const out = mkdtempSync(join(tmpdir(), 'ritm-workspace-data-'));
    execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
    const published = JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8')) as SourceSnapshot;
    const full = indexWorkspace(published);
    const milestones = new Set(published.items.filter((entry) => entry.kind === 'milestone').map((m) => m.sourceId));
    expect(milestones.size).toBe(10);
    const linked = full.filter((row) => row.item.kind !== 'milestone' && row.facets.milestone.length > 0);
    expect(linked.length).toBeGreaterThan(0);
    expect(linked.filter((row) => row.facets.milestone.some((id) => !milestones.has(id)))).toEqual([]);
    for (const id of milestones) expect(linked.some((row) => row.facets.milestone.includes(id))).toBe(true);
  });

  it('WS-T-12-02 distinguishes hard, soft and conditional relationships', () => {
    const typed = indexWorkspace({
      schemaVersion: 1,
      revision,
      queue: [],
      items: [
        item('task', 'PT-010', {}),
        item('task', 'PT-011', {}, [link('soft', 'PT-010', 'task:PT-010')]),
        item('task', 'PT-012', {}, [link('hard', 'PT-010', 'task:PT-010')]),
        item('task', 'PT-013', {}, [link('conditional', 'PT-010', 'task:PT-010')]),
      ],
    });
    const facet = (id: string) => typed.find((row) => row.item.sourceId === id)?.facets.dependencies;
    expect([facet('PT-011'), facet('PT-012'), facet('PT-013')]).toEqual([['soft'], ['hard'], ['conditional']]);
    // Only a hard prerequisite orders the dependency sort.
    const rank = (id: string) => typed.find((row) => row.item.sourceId === id)?.sort.dependency;
    expect([rank('PT-011'), rank('PT-012'), rank('PT-013')]).toEqual([0, 1, 0]);
  });

  it('WS-T-12-04 reports unknown readiness when evidence is missing, never ready', () => {
    const task = rows.find((row) => row.item.sourceId === 'PT-002')?.item;
    if (!task) throw new Error('missing task fixture');
    expect(workspaceReadiness(task, undefined).state).toBe('unknown');
    expect(workspaceReadiness(task, { authorization: true }).state).toBe('unknown');
    expect(rows.every((row) => row.readiness.state === 'unknown')).toBe(true);
  });
});
