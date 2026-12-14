// DP-03 Decisions page (WS-10): the rendered queue order and the lead text in both modes. CI browser E2E is paused
// (G-124), so this jsdom test proves the visible order. Data here is synthetic and has no authority.
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { Data } from '../../../docs/research/dashboard/app/src/data.ts';

const backend = vi.hoisted(() => ({ rpc: vi.fn(), loadSnapshot: vi.fn() }));

vi.mock('../../../docs/research/dashboard/app/src/data.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../docs/research/dashboard/app/src/data.ts')>()),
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

const revision = 'a'.repeat(40);
// Stored out of order on purpose: the page must show numeric source queue order.
const stored = [
  { order: '10', id: 'PO-010' },
  { order: '2', id: 'PA-002' },
  { order: '1', id: 'PA-001' },
];

function data(): Data {
  return {
    plan: {
      meta: { head: revision.slice(0, 7) },
      sheet: {
        order: stored.map(({ order, id }) => ({
          order,
          decision: `Decide ${id}`,
          kind: 'ADR candidate',
          neededBy: 'M1',
          entries: '1',
          source: 'docs/q.md',
        })),
        // One row in every table, so the scan below sees data cells (a header with no rows is reported by the scan).
        entries: [
          {
            entry: 'PA-001',
            name: 'Entry',
            milestone: 'M1',
            effort: '1',
            scope: 'in',
            needsFirst: 'PO-001',
            unblocks: 'PA-002',
            decision: 'ADR-900',
          },
        ],
        tasks: [],
      },
      adrCandidates: [{ id: 'ADR-900', question: 'Which option?', entries: ['PA-001'], milestone: 'M1' }],
      risks: [
        {
          id: 'RISK-900',
          risk: 'A risk',
          cause: 'c',
          effect: 'e',
          likelihood: 'low',
          mitigation: 'none',
          owner: 'Owner',
          existing: '',
        },
      ],
      questions: [
        {
          id: 'OD-900',
          question: 'Decide?',
          why: 'w',
          options: 'o',
          owner: 'Owner',
          existing: '',
          neededBy: 'M1',
          refs: { pf: [], pa: [], pt: [], pm: [] },
        },
      ],
      milestones: [],
    },
    byId: new Map(),
    entry: new Map(),
  } as unknown as Data;
}

function sourceItem(sourceId: string) {
  return {
    key: `decision:${sourceId}`,
    sourceId,
    kind: 'decision',
    title: sourceId,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: [],
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

async function renderPage(lang: 'ro' | 'en' = 'en') {
  const { AppContext } = await import('../../../docs/research/dashboard/app/src/ctx.tsx');
  const { PlanningProvider } = await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const { Decisions } = await import('../../../docs/research/dashboard/app/src/views/Decisions.tsx');
  const { copy } = await import('../../../docs/research/dashboard/app/src/copy.ts');
  const page: ReactElement = (
    <AppContext.Provider
      value={{ lang, setLang: () => undefined, theme: 'dark', setTheme: () => undefined, data: data() }}
    >
      <PlanningProvider head={revision.slice(0, 7)}>
        <Decisions params={new URLSearchParams()} />
      </PlanningProvider>
    </AppContext.Provider>
  );
  render(page);
  return copy;
}

const visibleOrder = () => [...document.querySelectorAll('.queue a .n')].map((cell) => cell.textContent);

test('DP-03 WS-T-10-01 the rendered Decisions page lists the queue in numeric source order', async () => {
  const copy = await renderPage();
  expect(visibleOrder()).toEqual(['1', '2', '10']);
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.queue a')].map((link) => link.getAttribute('href'));
  expect(links).toEqual(['#/decizii/1', '#/decizii/2', '#/decizii/10']);
  // Without private planning, the choices stay in this browser and the export button is offered.
  expect(screen.getByText(copy('en', 'decLead'))).toBeTruthy();
  expect(screen.queryByText(copy('en', 'decLeadPlanning'))).toBeNull();
  expect(screen.getByRole<HTMLButtonElement>('button', { name: copy('en', 'exportBtn') }).disabled).toBe(false);
  // G-126: the page has no WCAG 2.2 A or AA violation AccessLint finds in jsdom.
  expect(document.body).toBeAccessible();
});

test('DP-03 WS-T-10-01 with private planning configured the page keeps the order and says where saves go', async () => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision,
    items: stored.map(({ id }) => sourceItem(id)),
    queue: stored.map(({ order, id }) => ({
      order,
      key: `decision:${id}`,
      fingerprint: 'c'.repeat(64),
      sourcePath: 'docs/queue.md',
    })),
  });
  backend.rpc.mockResolvedValue({
    data: {
      revision,
      planningRevision: 1,
      asOf: '2026-12-14T10:00:00Z',
      items: [
        {
          key: 'decision:PO-010',
          revision: 1,
          priority: null,
          outcome: 'defer',
          rationale: 'Synthetic',
          note: null,
          updatedAt: '2026-12-14T09:00:00Z',
        },
      ],
      reconciliationKeys: [],
    },
    status: 200,
    error: null,
  });
  for (const lang of ['en', 'ro'] as const) {
    const copy = await renderPage(lang);
    expect(screen.getByText(copy(lang, 'decLeadPlanning'))).toBeTruthy();
    expect(screen.queryByText(copy(lang, 'decLead'))).toBeNull();
    // The browser-only export is off in this mode, as the lead text no longer offers it.
    expect(screen.getByRole<HTMLButtonElement>('button', { name: copy(lang, 'exportBtn') }).disabled).toBe(true);
    const queue = document.querySelector<HTMLElement>('.queue');
    if (!queue) throw new Error('queue missing');
    // The server-confirmed outcome appears on its own row, in source order.
    await within(queue).findByText(copy(lang, 'dDefer'));
    expect(visibleOrder()).toEqual(['1', '2', '10']);
    expect(within(queue).getAllByRole('link').at(-1)?.textContent).toContain(copy(lang, 'dDefer'));
    cleanup();
  }
});
