// WS-17 readiness board and dependency explorer in the Workspace (WS-T-17, WS-T-17-01 to WS-T-17-04, jsdom half).
// Readiness evidence is synthetic and passed the way an authorized caller passes it; the public route supplies none.
// The owner case uses the in-memory planning double (tests/research/planning-backend.ts), which carries no authority.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { planningBackend } from '../../research/planning-backend.ts';
import type { WorkspaceEvidence } from '../../../docs/research/dashboard/app/src/workspaceList.ts';

const backend = vi.hoisted(() => ({ rpc: vi.fn(), loadSnapshot: vi.fn() }));
const head = 'a'.repeat(7);
const revision = 'a'.repeat(40);

vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({
  useApp: () => ({ lang: 'en', data: { plan: { meta: { head: 'a'.repeat(7) } } } }),
  useLocale: () => 'en-US',
  useT: () => () => 'Workspace',
  readStored: () => null,
}));
vi.mock('../../../docs/research/dashboard/app/src/data.ts', () => ({
  loadSourceSnapshot: backend.loadSnapshot,
}));
vi.mock('../../../docs/research/dashboard/app/src/planningGateway.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../docs/research/dashboard/app/src/planningGateway.ts')>()),
  connectPlanningClient: async () => ({
    rpc: backend.rpc,
    auth: {
      onAuthStateChange: (listener: (event: string, session: object) => void) => {
        queueMicrotask(() => listener('INITIAL_SESSION', { user: { id: 'synthetic-owner' } }));
        return { data: { subscription: { unsubscribe: () => undefined } } };
      },
      stopAutoRefresh: () => undefined,
      signOut: async () => ({ error: null }),
    },
  }),
}));

// jsdom has no modal dialog support; opening is enough for these checks.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};

type Edge = [kind: string, target: string | null, sourceId?: string];
function sourceItem(kind: string, sourceId: string, edges: Edge[] = []) {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: `Title ${sourceId}`,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: edges.map(([edgeKind, target, id]) => ({
      kind: edgeKind,
      sourceId: id ?? target?.split(':')[1] ?? 'PA-099',
      targetKey: target,
      sourcePath: 'docs/research/ritm-implementation-plan.md',
    })),
  };
}

// PT-020 to PT-033 depend on PA-001, so its graph has more dependents than one side draws at first.
const many = Array.from({ length: 14 }, (_, index) =>
  sourceItem('task', `PT-${String(index + 20).padStart(3, '0')}`, [['hard', 'decision:PA-001']]),
);
const items = [
  sourceItem('decision', 'PA-001', [['affects', 'task:PT-001']]),
  sourceItem('proposal', 'PF-001', [['soft', 'proposal:PF-002']]),
  sourceItem('proposal', 'PF-002'),
  sourceItem('task', 'PT-001', [
    ['hard', 'decision:PA-001'],
    ['hard', 'task:PT-002'],
    ['conditional', 'proposal:PF-001'],
    ['hard', null, 'PA-099'],
  ]),
  sourceItem('task', 'PT-002'),
  sourceItem('task', 'PT-003', [['hard', 'decision:PA-001']]),
  ...many,
];
const keys = items.map(({ key }) => key);
const cleared = { authorization: true, decisionsResolved: true, completionMapped: true, stopConditionsCleared: true };
const evidence: WorkspaceEvidence = {
  revision,
  asOf: Date.UTC(2026, 11, 14),
  items: new Map([
    ['task:PT-002', { readiness: cleared }],
    ['task:PT-003', { readiness: { ...cleared, prerequisites: { 'decision:PA-001': false } } }],
    [
      'task:PT-001',
      {
        readiness: {
          ...cleared,
          authorization: false,
          prerequisites: { 'decision:PA-001': false, 'task:PT-002': false },
        },
      },
    ],
  ]),
};
let planning: ReturnType<typeof planningBackend>;

beforeEach(() => {
  planning = planningBackend(revision, keys);
  backend.loadSnapshot.mockResolvedValue({ schemaVersion: 1, revision, items, queue: [] });
  backend.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name === 'workspace_list_views') {
      return { data: { asOf: '2026-12-14T10:00:00Z', views: [] }, status: 200, error: null };
    }
    return planning.rpc(name, args);
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
  vi.clearAllMocks();
  window.history.replaceState(null, '', '#/');
});

async function workspace(hash: string, withEvidence = true) {
  window.history.replaceState(null, '', hash);
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  const result = render(withEvidence ? <Workspace evidence={evidence} /> : <Workspace />);
  await screen.findByText(/^Matching records/);
  return result;
}

const lane = (name: string) => screen.getByRole('region', { name: new RegExp(`^${name} \\(`) });
const laneIds = (name: string) =>
  within(lane(name))
    .queryAllByRole('listitem')
    .filter((entry) => entry.classList.contains('board-card'))
    .map((card) => card.querySelector('code')?.textContent);

test('WS-T-17 switches the Workspace to the readiness board and keeps the public route free of private data', async () => {
  const { container } = await workspace('#/workspace?kind=task', false);
  const layouts = screen.getByRole('navigation', { name: 'Layout' });
  expect(within(layouts).getByRole('link', { name: 'List' }).getAttribute('aria-current')).toBe('page');
  window.location.hash = within(layouts).getByRole('link', { name: 'Readiness board' }).getAttribute('href') ?? '';
  const board = await screen.findByRole('region', { name: 'Readiness board' });
  expect(window.location.hash).toBe('#/workspace?kind=task&layout=board');
  // No readiness evidence on the public route: every task is unknown, nothing is ready.
  expect(laneIds('Unknown')).toHaveLength(17);
  expect([laneIds('Ready'), laneIds('Blocked'), laneIds('Needs decision')]).toEqual([[], [], []]);
  expect(within(board).queryByText(/Business priority|Critical|High|Medium|Low|Unassigned/)).toBeNull();
  expect(backend.rpc).not.toHaveBeenCalled();
  expect(container).toBeAccessible();
});

test('WS-T-17-01 computes the four lanes from readiness evidence', async () => {
  await workspace('#/workspace?kind=task&layout=board');
  expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
    'Ready (1)',
    'Blocked (1)',
    'Needs decision (1)',
    'Unknown (14)',
  ]);
  expect(laneIds('Ready')).toEqual(['PT-002']);
  expect(laneIds('Blocked')).toEqual(['PT-001']);
  expect(laneIds('Needs decision')).toEqual(['PT-003']);
  // Fourteen unknown cards fit in one step of the lane: all drawn, no "Show more".
  expect(laneIds('Unknown')).toHaveLength(14);
  expect(within(lane('Unknown')).queryByRole('button', { name: /^Show \d+ more/ })).toBeNull();
});

test('WS-T-17-01 a lane draws a bounded number of cards and "Show more" draws the rest', async () => {
  const { ReadinessBoard, laneStep } =
    await import('../../../docs/research/dashboard/app/src/components/ReadinessBoard.tsx');
  const { indexWorkspace } = await import('../../../docs/research/dashboard/app/src/workspaceList.ts');
  const { workspaceCopy } = await import('../../../docs/research/dashboard/app/src/workspaceCopy.ts');
  const tasks = Array.from({ length: laneStep + 5 }, (_, index) => sourceItem('task', `PT-${String(index + 100)}`));
  const rows = indexWorkspace({ schemaVersion: 1, revision, items: tasks, queue: [] });
  const dictionary: Record<string, string> = workspaceCopy.en;
  render(
    <ReadinessBoard
      rows={rows}
      kindOf={() => 'task'}
      label={(key) => dictionary[key] ?? key}
      open={() => undefined}
      showGraph={() => undefined}
    />,
  );
  expect(laneIds('Unknown')).toHaveLength(laneStep);
  fireEvent.click(within(lane('Unknown')).getByRole('button', { name: 'Show 5 more (5 not shown)' }));
  expect(laneIds('Unknown')).toHaveLength(laneStep + 5);
  expect(within(lane('Unknown')).queryByRole('button', { name: /^Show \d+ more/ })).toBeNull();
});

test('WS-T-17-02 shows every blocker reason of a card, not only the first', async () => {
  await workspace('#/workspace?kind=task&layout=board');
  const card = within(lane('Blocked'))
    .getAllByRole('listitem')
    .find((entry) => entry.classList.contains('board-card'));
  if (!card) throw new Error('blocked card missing');
  expect(within(card).getByText('Reasons: 5', { exact: false })).toBeTruthy();
  expect(
    [...(card.querySelector('.board-reasons') as HTMLElement).querySelectorAll('.board-reason')].map(
      (entry) => entry.textContent,
    ),
  ).toEqual([
    'Authorization · Blocked',
    'Hard prerequisite · PA-001 · Blocked · decision',
    'Hard prerequisite · PT-002 · Blocked',
    'Conditional prerequisite · PF-001 · Unknown',
    'Hard prerequisite · PA-099 · Unknown',
  ]);
});

test('WS-T-17-03 draws typed edges from the register only, with a keyboard path and a text alternative', async () => {
  const { container } = await workspace('#/workspace?layout=graph&focus=task%3APT-001');
  const graph = screen.getByRole('region', { name: 'Dependency graph of PT-001' });
  // Each type has its own line pattern and weight, not only a colour.
  const paths = [...graph.querySelectorAll<SVGPathElement>('svg.dep-lines path')];
  expect(paths.map((path) => path.dataset.kind)).toEqual(['hard', 'hard', 'conditional', 'hard']);
  const style = (kind: string) => {
    const path = paths.find((entry) => entry.dataset.kind === kind);
    return [path?.getAttribute('stroke-dasharray'), path?.getAttribute('stroke-width')];
  };
  expect(new Set([JSON.stringify(style('hard')), JSON.stringify(style('conditional'))]).size).toBe(2);
  expect(graph.querySelector('svg.dep-lines')?.getAttribute('aria-hidden')).toBe('true');
  // The "affects" edge of PA-001 to PT-001 is not a dependency: PT-001 has no dependents.
  expect(within(graph).getByText('Depended on by (0) — may unblock, not guaranteed')).toBeTruthy();
  const table = within(graph).getByRole('table', { name: 'Dependency edges of PT-001' });
  expect(
    within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => [...row.querySelectorAll('td')].slice(0, 3).map((cell) => cell.textContent)),
  ).toEqual([
    ['Depends on', 'PA-001', 'Hard prerequisite'],
    ['Depends on', 'PT-002', 'Hard prerequisite'],
    ['Depends on', 'PF-001', 'Conditional prerequisite'],
    ['Depends on', 'PA-099 · Unresolved source reference', 'Hard prerequisite'],
  ]);
  expect(container).toBeAccessible();
  // Keyboard: the node is a button named with its edge type; activating it recentres and focus follows.
  const node = within(graph).getByRole('button', {
    name: 'PA-001 hard · Depends on · Centre the graph on this record',
  });
  node.focus();
  fireEvent.click(node);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  const centred = await screen.findByRole('region', { name: 'Dependency graph of PA-001' });
  expect(window.location.hash).toBe('#/workspace?layout=graph&focus=decision%3APA-001');
  await waitFor(() => expect(document.activeElement?.className).toContain('dep-centre'));
  // Sixteen dependents: twelve are drawn until "Show all"; the table lists every one.
  expect(centred.querySelectorAll('svg.dep-lines path')).toHaveLength(12);
  expect(within(centred).getByText('Depended on by · 4 more not drawn')).toBeTruthy();
  expect(within(centred).getAllByRole('row')).toHaveLength(17);
  fireEvent.click(within(centred).getByRole('button', { name: 'Show all 16 · Depended on by' }));
  expect(centred.querySelectorAll('svg.dep-lines path')).toHaveLength(16);
  expect(container).toBeAccessible();
});

test('WS-T-17-03 opens the graph from a card and from the record drawer', async () => {
  await workspace('#/workspace?kind=task&layout=board');
  fireEvent.click(within(lane('Needs decision')).getByRole('button', { name: 'Dependency graph · PT-003' }));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await screen.findByRole('region', { name: 'Dependency graph of PT-003' });
  expect(window.location.hash).toBe('#/workspace?kind=task&layout=graph&focus=task%3APT-003');
  await waitFor(() => expect(document.activeElement?.textContent).toContain('PT-003'));
  fireEvent.click(document.activeElement as HTMLElement);
  const drawer = await screen.findByRole('dialog', { hidden: true });
  fireEvent.click(within(drawer).getByRole('button', { name: 'Dependency graph', hidden: true }));
  expect(window.location.hash).toBe('#/workspace?kind=task&layout=graph&focus=task%3APT-003');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  // The graph was already centred on PT-003: focus still moves to its centre, not to the page body.
  await waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).toBeNull());
  await waitFor(() => expect(document.activeElement?.className).toContain('dep-centre'));
  expect(document.activeElement?.textContent).toContain('PT-003');
});

test('WS-T-17-03 a node names its side, and a self-edge keeps focus on the centre without a pending move', async () => {
  const self = sourceItem('task', 'PT-090', [['hard', 'task:PT-090']]);
  backend.loadSnapshot.mockResolvedValue({ schemaVersion: 1, revision, items: [...items, self], queue: [] });
  await workspace('#/workspace?layout=graph&focus=decision%3APA-001');
  const graph = screen.getByRole('region', { name: 'Dependency graph of PA-001' });
  expect(
    within(graph).getByRole('button', { name: 'PT-001 hard · Depended on by · Centre the graph on this record' }),
  ).toBeTruthy();
  window.location.hash = '#/workspace?layout=graph&focus=task%3APT-090';
  const centred = await screen.findByRole('region', { name: 'Dependency graph of PT-090' });
  const selfNode = within(centred).getByRole('button', {
    name: 'PT-090 hard · Depends on · Centre the graph on this record',
  });
  selfNode.focus();
  fireEvent.click(selfNode);
  expect(document.activeElement?.className).toContain('dep-centre');
  expect(window.location.hash).toBe('#/workspace?layout=graph&focus=task%3APT-090');
  // No move is left pending: a later change of centre that the owner did not make in the graph keeps focus put.
  const layoutLink = within(screen.getByRole('navigation', { name: 'Layout' })).getByRole('link', { name: 'List' });
  layoutLink.focus();
  window.location.hash = '#/workspace?layout=graph&focus=decision%3APA-001';
  await screen.findByRole('region', { name: 'Dependency graph of PA-001' });
  expect(document.activeElement).toBe(layoutLink);
});

test('WS-T-17-04 dragging or keyboard moves on the board change no lane, status or planning record', async () => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  window.history.replaceState(null, '', '#/workspace?kind=task&layout=board');
  const { PlanningProvider } = await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  const { container } = render(
    <PlanningProvider head={head}>
      <Workspace evidence={evidence} />
    </PlanningProvider>,
  );
  await screen.findByRole('region', { name: 'Readiness board' });
  await waitFor(() => expect(backend.rpc).toHaveBeenCalledWith('workspace_get_planning', expect.anything()));
  const before = ['Ready', 'Blocked', 'Needs decision', 'Unknown'].map(laneIds);
  const hash = window.location.hash;
  // Nothing on the board can be picked up.
  expect(container.querySelectorAll('[draggable="true"]')).toHaveLength(0);
  const card = container.querySelector<HTMLElement>('.board-card[data-key="task:PT-001"]');
  const target = lane('Ready');
  if (!card) throw new Error('card missing');
  await act(async () => {
    const data = { setData: () => undefined, getData: () => 'task:PT-001', dropEffect: 'move', effectAllowed: 'move' };
    fireEvent.dragStart(card, { dataTransfer: data });
    fireEvent.dragEnter(target, { dataTransfer: data });
    fireEvent.dragOver(target, { dataTransfer: data });
    fireEvent.drop(target, { dataTransfer: data });
    fireEvent.dragEnd(card, { dataTransfer: data });
    fireEvent.pointerDown(card);
    fireEvent.pointerMove(target);
    fireEvent.pointerUp(target);
    for (const key of [' ', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'Enter']) {
      fireEvent.keyDown(card, { key });
      fireEvent.keyDown(within(card).getByRole('button', { name: 'Open record · PT-001' }), { key });
    }
  });
  expect(['Ready', 'Blocked', 'Needs decision', 'Unknown'].map(laneIds)).toEqual(before);
  expect(window.location.hash).toBe(hash);
  expect(planning.mutations()).toEqual([]);
  expect(backend.rpc.mock.calls.map(([name]) => name)).not.toContain('workspace_mutate_planning');
});
