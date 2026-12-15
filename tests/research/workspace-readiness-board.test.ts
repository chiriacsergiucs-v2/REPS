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
  type RepositoryReadiness,
  type WorkspaceEvidence,
} from '../../docs/research/dashboard/app/src/workspaceList.ts';
import { readinessEvidence } from '../../docs/research/dashboard/workspace/model/readiness-evidence.mjs';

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
    const register = ['docs/source.md'];
    expect(card?.reasons).toEqual([
      { label: 'authorization', verified: true, decision: false },
      { label: 'decisionsResolved', verified: true, decision: true },
      { label: 'stopConditionsCleared', verified: false, decision: false },
      { label: 'hard', id: 'PA-001', verified: true, decision: true, registerPaths: register },
      { label: 'hard', id: 'PT-002', verified: true, decision: false, registerPaths: register },
      { label: 'conditional', id: 'ED-01', verified: false, decision: true, registerPaths: register },
      // An unresolved register reference stays a reason; its kind is unknown, so it is not called a decision.
      { label: 'hard', id: 'PA-099', verified: false, decision: false, registerPaths: register },
    ]);
  });

  it('WS-T-17-01 puts a decision blocker with unknown reasons in Needs decision and keeps the unknown reasons', () => {
    // Owner decision 2026-12-14: every verified blocker is an unresolved decision, the rest is unknown.
    const rows = indexWorkspace(
      snapshot,
      evidence([['task:PT-003', { readiness: { prerequisites: { 'decision:PA-001': false } } }]]),
    );
    const board = readinessBoard(rows, kindOf);
    const card = board.needsDecision.find(({ row }) => row.item.sourceId === 'PT-003');
    expect(board.needsDecision.map(({ row }) => row.item.sourceId)).toEqual(['PT-003']);
    expect(card?.reasons.map(({ label, id, verified, decision }) => [label, id, verified, decision])).toEqual([
      ['authorization', undefined, false, false],
      ['decisionsResolved', undefined, false, true],
      ['completionMapped', undefined, false, false],
      ['stopConditionsCleared', undefined, false, false],
      ['hard', 'PA-001', true, true],
    ]);
    // A verified blocker that is not a decision, next to the same decision, is Blocked.
    const mixed = indexWorkspace(
      snapshot,
      evidence([['task:PT-003', { readiness: { authorization: false, prerequisites: { 'decision:PA-001': false } } }]]),
    );
    expect(readinessBoard(mixed, kindOf).blocked.map(({ row }) => row.item.sourceId)).toEqual(['PT-003']);
  });

  it('WS-T-17-02 merges one typed edge recorded in two register sources into one reason with both paths', () => {
    const twice: SourceSnapshot = {
      ...snapshot,
      items: [
        item('decision', 'PA-001'),
        item('task', 'PT-009', [
          { kind: 'hard', sourceId: 'PA-001', targetKey: 'decision:PA-001', sourcePath: 'docs/plan.md' },
          { kind: 'hard', sourceId: 'PA-001', targetKey: 'decision:PA-001', sourcePath: 'docs/trace.md' },
        ]),
      ],
    };
    const rows = indexWorkspace(twice, evidence([['task:PT-009', { readiness: { ...cleared } }]]));
    const card = readinessBoard(rows, (key) => twice.items.find((entry) => entry.key === key)?.kind).unknown.find(
      ({ row }) => row.item.sourceId === 'PT-009',
    );
    expect(card?.reasons).toEqual([
      {
        label: 'hard',
        id: 'PA-001',
        verified: false,
        decision: true,
        registerPaths: ['docs/plan.md', 'docs/trace.md'],
      },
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

describe('WS-17 repository readiness evidence (G-138)', () => {
  const rev = 'c'.repeat(40);
  const items = [
    { key: 'proposal:PF-001' },
    { key: 'proposal:PF-002' },
    { key: 'proposal:PF-003' },
    { key: 'proposal:PF-004' },
    { key: 'proposal:PF-005' },
    { key: 'decision:PA-001' },
    { key: 'task:PT-001' },
    { key: 'task:PT-002' },
    { key: 'task:PT-003' },
    { key: 'task:PT-004' },
  ];
  const build = () =>
    readinessEvidence({
      revision: rev,
      items,
      queue: [{ key: 'decision:PA-001' }],
      entries: [
        { id: 'PF-001', scope: 'selected', registerStatus: 'in register', registerIds: ['F-001'] },
        // Selected, but more than its register row: not stated for the entry.
        { id: 'PF-002', scope: 'selected', registerStatus: 'partly covered', registerIds: ['F-001'] },
        { id: 'PF-003', scope: 'not selected', registerStatus: 'in register', registerIds: ['F-005'] },
        // The proposal says "not selected" but the manifest selects its row: the sources disagree.
        { id: 'PF-004', scope: 'not selected', registerStatus: 'in register', registerIds: ['F-001'] },
        { id: 'PF-005', scope: 'not in register', registerStatus: 'new', registerIds: [] },
      ],
      selectedFeatures: new Set(['F-001']),
      mappedTasks: [
        { id: 'PT-001', approval: 'owner-approved', completion: 'not-complete' },
        { id: 'PT-002', approval: 'owner-approved', completion: 'verified' },
        { id: 'PT-003', approval: 'owner-approved', completion: 'unknown' },
        { id: 'PT-004', approval: 'pending', completion: 'not-complete' },
      ],
    });

  it('WS-T-17-01 states a check only where a repository source states it, with its paths, and nothing else', () => {
    const { revision: built, records, prerequisites } = build();
    const proposals = 'docs/research/ritm-feature-proposals.md';
    const scope = 'docs/flow-10/scope-manifest.json';
    const trace = 'docs/research/ritm-execution-traceability.md';
    const mapping = 'docs/research/dashboard/workspace/pt-wp-mapping.json';
    expect(built).toBe(rev);
    expect(records).toEqual({
      'proposal:PF-001': { authorization: { value: true, sources: [proposals, scope] } },
      'proposal:PF-003': { authorization: { value: false, sources: [proposals, scope] } },
      'decision:PA-001': { decisionsResolved: { value: false, sources: [trace] } },
      'task:PT-001': { completionMapped: { value: true, sources: [mapping] } },
      'task:PT-002': { completionMapped: { value: true, sources: [mapping] } },
      'task:PT-003': { completionMapped: { value: true, sources: [mapping] } },
    });
    expect(prerequisites).toEqual({
      'decision:PA-001': { value: false, sources: [trace] },
      'task:PT-001': { value: false, sources: [mapping, 'docs/backlog.md'] },
      'task:PT-002': { value: true, sources: [mapping, 'docs/backlog.md'] },
    });
    // Stop conditions are stated nowhere; a pending mapping states nothing.
    expect(JSON.stringify(records)).not.toContain('stopConditionsCleared');
    expect(records['task:PT-004']).toBeUndefined();
    expect(() =>
      readinessEvidence({
        ...build(),
        revision: 'abc',
        items,
        queue: [],
        entries: [],
        selectedFeatures: new Set(),
        mappedTasks: [],
      }),
    ).toThrow();
  });

  it('WS-T-17-01 uses repository evidence only for its own revision and lets a caller fill only what it leaves unknown', () => {
    const repository = {
      revision,
      records: { 'task:PT-003': { authorization: { value: true, sources: ['docs/a.md'] } } },
      prerequisites: { 'decision:PA-001': { value: false, sources: ['docs/b.md'] } },
    };
    const caller = evidence([
      [
        'task:PT-003',
        { readiness: { authorization: false, completionMapped: true, prerequisites: { 'decision:PA-001': true } } },
      ],
    ]);
    const row = indexWorkspace(snapshot, caller, repository).find(({ item }) => item.sourceId === 'PT-003');
    expect(row?.readiness).toEqual({
      state: 'blocked',
      reasons: [
        { label: 'decisionsResolved', verified: false },
        { label: 'stopConditionsCleared', verified: false },
        { label: 'hard', id: 'PA-001', verified: true, sources: ['docs/b.md'] },
      ],
      passed: [{ label: 'authorization', sources: ['docs/a.md'] }],
    });
    const stale = indexWorkspace(snapshot, undefined, { ...repository, revision: 'd'.repeat(40) });
    expect(stale.every(({ readiness }) => readiness.state === 'unknown' && !readiness.passed)).toBe(true);
  });
});

describe('WS-17 on the full published dataset', () => {
  let published: SourceSnapshot;
  let repository: RepositoryReadiness;
  beforeAll(() => {
    // Build the published data the same way the dashboard does; the output folder is not committed.
    const out = mkdtempSync(join(tmpdir(), 'ws17-'));
    execFileSync('node', ['docs/research/dashboard/build-data.mjs', out], { encoding: 'utf8' });
    published = JSON.parse(readFileSync(join(out, 'workspace.json'), 'utf8')) as SourceSnapshot;
    repository = (JSON.parse(readFileSync(join(out, 'plan.json'), 'utf8')) as { readiness: RepositoryReadiness })
      .readiness;
  }, 120_000);

  it('WS-T-17-01 and WS-T-17-02 place every record in one lane with all of its reasons, each once', () => {
    const kinds = new Map(published.items.map(({ key, kind }) => [key, kind]));
    // Without evidence nothing is inferred: every record is unknown, none is ready.
    const bare = readinessBoard(indexWorkspace(published), (key) => kinds.get(key));
    expect(bare.unknown).toHaveLength(published.items.length);
    const rows = indexWorkspace(published, undefined, repository);
    const board = readinessBoard(rows, (key) => kinds.get(key));
    const placed = lanes.flatMap((lane) => board[lane].map(({ row }) => row.item.key));
    expect(placed.sort()).toEqual(rows.map(({ item }) => item.key).sort());
    for (const lane of lanes) {
      for (const { row, reasons } of board[lane]) {
        // One reason per typed prerequisite, however many register sources record it (PT-001 used to show 8).
        const pairs = new Set(
          row.item.relationships
            .filter(({ kind }) => kind === 'hard' || kind === 'conditional')
            .map(({ kind, sourceId }) => `${kind} ${sourceId}`),
        );
        const passed = row.readiness.passed?.length ?? 0;
        expect(reasons).toHaveLength(4 + pairs.size - passed);
        expect(new Set(reasons.map(({ label, id }) => `${label} ${id}`)).size).toBe(reasons.length);
        // Stop conditions are stated by no repository source: unknown on every card.
        expect(reasons).toContainEqual(expect.objectContaining({ label: 'stopConditionsCleared', verified: false }));
        // Every verified value names the repository paths that state it.
        for (const reason of reasons) if (reason.verified) expect(reason.sources?.length).toBeGreaterThan(0);
      }
    }
    expect(board.ready).toEqual([]);
    const card = (id: string) =>
      lanes.flatMap((lane) => board[lane]).find(({ row }) => row.item.sourceId === id) ?? null;
    expect(card('PT-001')?.reasons).toHaveLength(6);
    // A queued owner decision is itself unresolved.
    expect(card('PA-005')?.lane).toBe('needsDecision');
    // PT-049 needs PT-047, mapped to WP-046, whose ledger row is Done (batch B3): that prerequisite passes, with the
    // paths that say so; the open owner decisions PA-008 and PA-009 leave the card in needsDecision.
    const pt049 = card('PT-049');
    expect(pt049?.lane).toBe('needsDecision');
    expect(pt049?.reasons.find(({ id }) => id === 'PT-047')).toBeUndefined();
    expect(pt049?.row.readiness.passed).toContainEqual({
      label: 'hard',
      id: 'PT-047',
      sources: ['docs/research/dashboard/workspace/pt-wp-mapping.json', 'docs/backlog.md'],
    });
    // Authorization from the proposal's scope cell and the scope manifest only.
    expect(card('PF-099')?.row.readiness.passed).toContainEqual({
      label: 'authorization',
      sources: ['docs/research/ritm-feature-proposals.md', 'docs/flow-10/scope-manifest.json'],
    });
    expect(card('PF-001')?.reasons[0]).toMatchObject({ label: 'authorization', verified: true });
    // Records no source speaks for stay unknown on every check.
    for (const kind of ['early-decision', 'risk', 'milestone', 'catalogue', 'raw']) {
      const own = rows.filter(({ item }) => item.kind === kind);
      expect(own.length).toBeGreaterThan(0);
      expect(own.every(({ readiness }) => readiness.state === 'unknown' && !readiness.passed)).toBe(true);
    }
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
