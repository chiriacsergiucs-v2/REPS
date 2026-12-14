// WS-17 readiness board and dependency explorer, pure model (WS-T-17, WS-T-17-01 to WS-T-17-03, unit half). Lanes are
// computed from the WS-12 readiness result and the typed dependency register only; the full published dataset is
// built the same way the dashboard builds it.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { graphIndex, hasEdges, neighbourhood } from '../../docs/research/dashboard/app/src/dependencyGraph.ts';
import { lanes, readinessBoard } from '../../docs/research/dashboard/app/src/readinessBoard.ts';
import { restoreView } from '../../docs/research/dashboard/app/src/savedViews.ts';
import type { SourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import {
  indexWorkspace,
  type ReadinessEvidence,
  type WorkspaceEvidence,
} from '../../docs/research/dashboard/app/src/workspaceList.ts';

type Item = SourceSnapshot['items'][number];
const revision = 'a'.repeat(40);
function item(kind: string, sourceId: string, relationships: Item['relationships'] = [], raw: Item['raw'] = {}): Item {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: `Title ${sourceId}`,
    raw: { id: sourceId, ...raw },
    provenance: { sourceId, paths: ['docs/source.md'], revision, fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships,
  };
}
const edge = (kind: string, sourceId: string, targetKey: string | null): Item['relationships'][number] => ({
  kind,
  sourceId,
  targetKey,
  sourcePath: 'docs/source.md',
});
const cleared = { authorization: true, decisionsResolved: true, completionMapped: true, stopConditionsCleared: true };

const snapshot: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  queue: [],
  items: [
    item('decision', 'PA-001', [edge('affects', 'PT-001', 'task:PT-001')]),
    item('early-decision', 'ED-01'),
    item('proposal', 'PF-001', [edge('soft', 'PF-002', 'proposal:PF-002')]),
    item('proposal', 'PF-002'),
    item('task', 'PT-001', [
      edge('part-of', 'PF-001', 'proposal:PF-001'),
      edge('milestone', 'PM-01', null),
      edge('hard', 'PA-001', 'decision:PA-001'),
      edge('hard', 'PT-002', 'task:PT-002'),
      edge('conditional', 'ED-01', 'early-decision:ED-01'),
      edge('hard', 'PA-099', null),
    ]),
    // Mentions PT-001 in its text but has no register edge to it: no link may be inferred.
    item('task', 'PT-002', [], { notes: 'Waits on PT-001 and PA-001' }),
    item('task', 'PT-003', [edge('hard', 'PA-001', 'decision:PA-001')]),
    item('task', 'PT-004'),
  ],
};
const kindOf = (key: string) => snapshot.items.find((entry) => entry.key === key)?.kind;

function evidence(items: [string, { readiness: ReadinessEvidence }][]): WorkspaceEvidence {
  return { revision, asOf: 0, items: new Map(items) };
}

describe('WS-17 readiness lanes', () => {
  it('WS-T-17-01 computes the four lanes from readiness evidence and keeps unknown out of ready', () => {
    const rows = indexWorkspace(
      snapshot,
      evidence([
        ['task:PT-004', { readiness: cleared }],
        // Every verified blocker is a decision: the decisions check and a hard prerequisite on a decision record.
        [
          'task:PT-003',
          { readiness: { ...cleared, decisionsResolved: false, prerequisites: { 'decision:PA-001': false } } },
        ],
        // A verified decision blocker next to a verified task prerequisite: blocked, not only a decision.
        [
          'task:PT-001',
          {
            readiness: {
              ...cleared,
              prerequisites: { 'decision:PA-001': false, 'task:PT-002': false, 'early-decision:ED-01': true },
            },
          },
        ],
        // All checks cleared except one unknown: unknown, never ready.
        ['task:PT-002', { readiness: { authorization: true, decisionsResolved: true, completionMapped: true } }],
      ]),
    );
    const board = readinessBoard(rows, kindOf);
    const ids = (lane: (typeof lanes)[number]) => board[lane].map(({ row }) => row.item.sourceId);
    expect(lanes).toEqual(['ready', 'blocked', 'needsDecision', 'unknown']);
    expect(ids('ready')).toEqual(['PT-004']);
    expect(ids('needsDecision')).toEqual(['PT-003']);
    expect(ids('blocked')).toEqual(['PT-001']);
    expect(ids('unknown')).toEqual(['PA-001', 'ED-01', 'PF-001', 'PF-002', 'PT-002']);
    // Without evidence (the public route), nothing is ready, blocked or waiting on a decision.
    const publicBoard = readinessBoard(indexWorkspace(snapshot), kindOf);
    expect(publicBoard.unknown).toHaveLength(snapshot.items.length);
    expect([publicBoard.ready, publicBoard.blocked, publicBoard.needsDecision]).toEqual([[], [], []]);
  });

  it('WS-T-17-02 keeps every blocker reason on a card, verified and unknown, with decisions marked', () => {
    const rows = indexWorkspace(
      snapshot,
      evidence([
        [
          'task:PT-001',
          {
            readiness: {
              authorization: false,
              decisionsResolved: false,
              completionMapped: true,
              prerequisites: { 'decision:PA-001': false, 'task:PT-002': false },
            },
          },
        ],
      ]),
    );
    const card = readinessBoard(rows, kindOf).blocked.find(({ row }) => row.item.sourceId === 'PT-001');
    expect(card?.reasons).toEqual([
      { label: 'authorization', verified: true, decision: false },
      { label: 'decisionsResolved', verified: true, decision: true },
      { label: 'stopConditionsCleared', verified: false, decision: false },
      { label: 'hard', id: 'PA-001', verified: true, decision: true },
      { label: 'hard', id: 'PT-002', verified: true, decision: false },
      { label: 'conditional', id: 'ED-01', verified: false, decision: true },
      // An unresolved register reference stays a reason; its kind is unknown, so it is not called a decision.
      { label: 'hard', id: 'PA-099', verified: false, decision: false },
    ]);
  });

  it('WS-T-17 a saved view keeps the board or graph layout and lists an unknown layout as not applied', () => {
    expect(restoreView({ queryVersion: 1, query: { layout: ['board'], kind: ['task'] } })).toEqual({
      params: new URLSearchParams('layout=board&kind=task'),
      suspended: [],
    });
    expect(restoreView({ queryVersion: 1, query: { layout: ['kanban'] } }).suspended).toEqual([
      { key: 'layout', values: ['kanban'], reason: 'unknownValue' },
    ]);
  });
});

describe('WS-17 dependency explorer', () => {
  const index = graphIndex(snapshot.items);

  it('WS-T-17-03 types every edge from the register and links nothing by text or other relationships', () => {
    const centre = neighbourhood(index, 'task:PT-001');
    expect(centre?.prerequisites.map(({ kind, sourceId, key }) => [kind, sourceId, key])).toEqual([
      ['hard', 'PA-001', 'decision:PA-001'],
      ['hard', 'PT-002', 'task:PT-002'],
      ['conditional', 'ED-01', 'early-decision:ED-01'],
      ['hard', 'PA-099', null],
    ]);
    expect(neighbourhood(index, 'decision:PA-001')?.dependents.map(({ kind, sourceId }) => [kind, sourceId])).toEqual([
      ['hard', 'PT-001'],
      ['hard', 'PT-003'],
    ]);
    expect(neighbourhood(index, 'proposal:PF-002')?.dependents.map(({ kind }) => kind)).toEqual(['soft']);
    // PT-002 names PT-001 and PA-001 in its text only; PA-001's "affects" edge is not a dependency.
    expect(neighbourhood(index, 'task:PT-002')?.prerequisites).toEqual([]);
    expect(neighbourhood(index, 'task:PT-001')?.dependents).toEqual([]);
    expect(hasEdges(index, 'task:PT-004')).toBe(false);
    expect(neighbourhood(index, 'task:missing')).toBeUndefined();
  });
});

describe('WS-17 on the full published dataset', () => {
  let published: SourceSnapshot;
  beforeAll(() => {
    // Build the published data the same way the dashboard does; the output folder is not committed.
    const out = mkdtempSync(join(tmpdir(), 'ws17-'));
    execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
    published = JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8')) as SourceSnapshot;
  }, 120_000);

  it('WS-T-17-01 and WS-T-17-02 place every record in one lane with all of its reasons', () => {
    const rows = indexWorkspace(published);
    const kinds = new Map(published.items.map(({ key, kind }) => [key, kind]));
    const board = readinessBoard(rows, (key) => kinds.get(key));
    const placed = lanes.flatMap((lane) => board[lane].map(({ row }) => row.item.key));
    expect(placed.sort()).toEqual(rows.map(({ item }) => item.key).sort());
    // The public dataset carries no readiness evidence: every record is unknown, none is ready.
    expect(board.unknown).toHaveLength(rows.length);
    for (const { row, reasons } of board.unknown) {
      expect(reasons.map((reason) => ({ ...reason, decision: undefined }))).toEqual(row.readiness.reasons);
      const prerequisites = row.item.relationships.filter(({ kind }) => kind === 'hard' || kind === 'conditional');
      expect(reasons).toHaveLength(4 + prerequisites.length);
    }
    expect(Math.max(...board.unknown.map(({ reasons }) => reasons.length))).toBeGreaterThan(5);
  });

  it('WS-T-17-03 keeps every register entry of each type across the whole graph, drawn once per typed pair', () => {
    const index = graphIndex(published.items);
    // A register entry is a typed edge with its source path; the same pair may be recorded in two sources.
    const entries = (kind: string, resolvedOnly: boolean) =>
      new Set(
        published.items.flatMap((entry) =>
          entry.relationships
            .filter((relation) => relation.kind === kind && (!resolvedOnly || relation.targetKey))
            .map((relation) => JSON.stringify([entry.key, relation.sourceId, relation.targetKey, relation.sourcePath])),
        ),
      ).size;
    const paths = (side: 'prerequisites' | 'dependents', kind: string) =>
      published.items
        .flatMap(({ key }) => neighbourhood(index, key)?.[side].filter((entry) => entry.kind === kind) ?? [])
        .reduce((sum, entry) => sum + entry.sourcePaths.length, 0);
    for (const kind of ['hard', 'soft', 'conditional'] as const) {
      expect(entries(kind, false)).toBeGreaterThan(0);
      expect(paths('prerequisites', kind)).toBe(entries(kind, false));
      expect(paths('dependents', kind)).toBe(entries(kind, true));
    }
    const merged = neighbourhood(index, 'proposal:PF-022')?.prerequisites.filter(
      ({ sourceId }) => sourceId === 'PF-002',
    );
    expect(merged?.map(({ kind, sourcePaths }) => [kind, sourcePaths.length])).toEqual([['hard', 2]]);
  });
});
