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
