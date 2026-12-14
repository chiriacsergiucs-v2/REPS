// DP-03 owner journeys in the shared planning editor and controls (WS-10, WS-11, WS-13). The backend is a typed
// synthetic fixture: it stands in for the planning API contract and carries no authority.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const backend = vi.hoisted(() => ({ rpc: vi.fn(), loadSnapshot: vi.fn() }));

vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({
  useApp: () => ({ lang: 'en' }),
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

const revision = 'a'.repeat(40);
const decision = 'decision:PA-001';
const task = 'task:PT-001';
type Row = {
  key: string;
  revision: number;
  priority: string | null;
  outcome: string | null;
  rationale: string | null;
  note: string | null;
  updatedAt: string;
};
let rows: Map<string, Row>;
let planningRevision: number;

function sourceItem(kind: string, sourceId: string) {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: sourceId,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: [],
  };
}

beforeEach(() => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  rows = new Map();
  planningRevision = 0;
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision,
    items: [sourceItem('decision', 'PA-001'), sourceItem('decision', 'PA-002'), sourceItem('task', 'PT-001')],
    queue: [{ order: '1', key: decision, fingerprint: 'c'.repeat(64), sourcePath: 'docs/queue.md' }],
  });
  // A minimal in-memory stand-in for the two planning operations this journey uses (WS-C-04, WS-C-05).
  backend.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name === 'workspace_mutate_planning') {
      const key = args.p_key as string;
      const current = rows.get(key);
      if ((current?.revision ?? 0) !== args.p_expected_revision) {
        return { data: null, status: 400, error: { code: '22023', message: 'stale_revision' } };
      }
      planningRevision += 1;
      const next: Row = {
        key,
        priority: null,
        outcome: null,
        rationale: null,
        note: null,
        ...current,
        ...(args.p_patch as Partial<Row>),
        revision: (current?.revision ?? 0) + 1,
        updatedAt: '2026-12-14T09:30:00Z',
      };
      rows.set(key, next);
      return { data: { revision, planningRevision, item: next }, status: 200, error: null };
    }
    const keys = args.p_keys as string[];
    return {
      data: {
        revision,
        planningRevision,
        asOf: '2026-12-14T10:00:00Z',
        items: [...rows.values()].filter((row) => keys.includes(row.key)),
        reconciliationKeys: [],
      },
      status: 200,
      error: null,
    };
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
  vi.clearAllMocks();
});

async function load() {
  return import('../../../docs/research/dashboard/app/src/planning.tsx');
}

test('DP-03 WS-T-10 WS-T-10-02 WS-T-10-03 records a draft outcome with rationale, then shows the server-confirmed state', async () => {
  const { PlanningProvider, PlanningItemEditor } = await load();
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningItemEditor itemKey={decision} kind="decision" />
    </PlanningProvider>,
  );
  const state = await screen.findByRole('group', { name: 'Server-confirmed state' });
  expect(within(state).getByText('The server holds no confirmed record for this item.')).toBeTruthy();
  expect(within(state).getByText('Governance · Draft')).toBeTruthy();
  const outcome = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Draft outcome' });
  expect([...outcome.options].map((option) => option.textContent)).toEqual([
    'None',
    'Approve',
    'Defer',
    'Reject',
    'Discuss',
  ]);
  fireEvent.change(outcome, { target: { value: 'approve' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Draft rationale' }), { target: { value: 'Synthetic why' } });
  // The draft is only local until the server confirms it.
  expect(within(state).getByText('Unsaved draft: these changes are not on the server yet.')).toBeTruthy();
  expect(within(state).getByText('Governance · Draft')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Save planning' }));
  await waitFor(() => expect(within(state).getByText(/^Confirmed revision 1 ·/)).toBeTruthy());
  expect(within(state).getByText('Confirmed outcome · Approve')).toBeTruthy();
  expect(within(state).getByText('Governance · Confirmed by the owner, not recorded in the repository')).toBeTruthy();
  expect(within(state).queryByText(/Unsaved draft/)).toBeNull();
  expect(within(state).getByRole('time').getAttribute('datetime')).toBe('2026-12-14T09:30:00.000Z');
  expect(backend.rpc).toHaveBeenCalledWith(
    'workspace_mutate_planning',
    expect.objectContaining({ p_key: decision, p_patch: { outcome: 'approve', rationale: 'Synthetic why' } }),
  );
});

test('DP-03 WS-T-10-04 WS-T-11-03 a confirmed Approve sends only planning fields and offers no status or authorization control', async () => {
  const { PlanningProvider, PlanningItemEditor } = await load();
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <section aria-label="decision">
        <PlanningItemEditor itemKey={decision} kind="decision" />
      </section>
      <section aria-label="task">
        <PlanningItemEditor itemKey={task} kind="task" />
      </section>
    </PlanningProvider>,
  );
  const decisionEditor = within(await screen.findByRole('region', { name: 'decision' }));
  const taskEditor = within(screen.getByRole('region', { name: 'task' }));
  await decisionEditor.findByRole('combobox', { name: 'Draft outcome' });
  const names = (scope: typeof decisionEditor, role: 'combobox' | 'textbox' | 'button' | 'checkbox' | 'radio') =>
    scope
      .queryAllByRole(role)
      .map((element) => element.getAttribute('aria-label') ?? element.closest('label')?.textContent);
  expect(names(decisionEditor, 'combobox')).toEqual([
    expect.stringMatching(/^Business priority/),
    expect.stringMatching(/^Draft outcome/),
  ]);
  expect(names(decisionEditor, 'textbox')).toEqual([
    expect.stringMatching(/^Draft rationale/),
    expect.stringMatching(/^Private note/),
  ]);
  expect(names(taskEditor, 'combobox')).toEqual([expect.stringMatching(/^Business priority/)]);
  expect(names(taskEditor, 'textbox')).toEqual([expect.stringMatching(/^Private note/)]);
  expect([...names(decisionEditor, 'checkbox'), ...names(decisionEditor, 'radio')]).toEqual([]);
  const buttons = [...decisionEditor.getAllByRole('button'), ...taskEditor.getAllByRole('button')];
  expect(buttons.map((button) => button.textContent)).toEqual([
    'Use confirmed values',
    'Save planning',
    'Use confirmed values',
    'Save planning',
  ]);
  const options = screen.getAllByRole('option').map((option) => option.textContent ?? '');
  expect(options.filter((option) => /status|done|progress|implement|authori|execut|start/i.test(option))).toEqual([]);

  fireEvent.change(decisionEditor.getByRole('combobox', { name: 'Draft outcome' }), { target: { value: 'approve' } });
  fireEvent.click(decisionEditor.getByRole('button', { name: 'Save planning' }));
  await waitFor(() => expect(decisionEditor.getByText('Confirmed outcome · Approve')).toBeTruthy());
  expect(
    decisionEditor.getByText(
      'A planning outcome, even Approve, does not authorize implementation or change its status.',
    ),
  ).toBeTruthy();
  const calls = backend.rpc.mock.calls.map(([name]) => name as string);
  // WS-15: signing in also reads the owner's saved views; no other command is sent.
  expect(new Set(calls)).toEqual(
    new Set(['workspace_get_planning', 'workspace_list_views', 'workspace_mutate_planning']),
  );
  for (const [name, args] of backend.rpc.mock.calls as [string, { p_patch?: object }][]) {
    if (name === 'workspace_mutate_planning') expect(Object.keys(args.p_patch ?? {})).toEqual(['outcome']);
  }
});

test('DP-03 WS-T-11 WS-T-11-01 WS-T-11-02 WS-T-REG-01 priority and note saved on one page appear on the other through the one shared store', async () => {
  const { PlanningProvider, PlanningItemEditor } = await load();
  // The Decisions page and the Workspace drawer render the same editor under one provider and one store.
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <section aria-label="Decisions">
        <PlanningItemEditor itemKey={decision} kind="decision" />
      </section>
      <section aria-label="Workspace">
        <PlanningItemEditor itemKey={decision} kind="decision" />
      </section>
    </PlanningProvider>,
  );
  const decisions = within(await screen.findByRole('region', { name: 'Decisions' }));
  const workspace = within(screen.getByRole('region', { name: 'Workspace' }));
  await workspace.findByRole('combobox', { name: 'Business priority' });
  fireEvent.change(workspace.getByRole('combobox', { name: 'Business priority' }), { target: { value: 'critical' } });
  fireEvent.change(workspace.getByRole('textbox', { name: 'Private note' }), { target: { value: 'Synthetic note' } });
  fireEvent.click(workspace.getByRole('button', { name: 'Save planning' }));
  await waitFor(() =>
    expect((decisions.getByRole('textbox', { name: 'Private note' }) as HTMLTextAreaElement).value).toBe(
      'Synthetic note',
    ),
  );
  expect((decisions.getByRole('combobox', { name: 'Business priority' }) as HTMLSelectElement).value).toBe('critical');
  expect(decisions.getByText('Business priority · Critical')).toBeTruthy();
  // A second session's newer save reaches this page on focus.
  rows.set(decision, { ...(rows.get(decision) as Row), revision: 2, note: 'From another session' });
  planningRevision += 1;
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
  await waitFor(() =>
    expect((decisions.getByRole('textbox', { name: 'Private note' }) as HTMLTextAreaElement).value).toBe(
      'From another session',
    ),
  );
  expect(decisions.getByText(/^Confirmed revision 2 ·/)).toBeTruthy();
});

test('DP-03 WS-T-13 WS-T-13-01 WS-T-13-02 WS-T-13-03 WS-T-13-04 WS-T-EXPORT-01 exports confirmed records only, pinned to the source, without requests', async () => {
  const blobs: Blob[] = [];
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:x'),
      revokeObjectURL: () => undefined,
    }),
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  rows.set(decision, {
    key: decision,
    revision: 3,
    priority: 'high',
    outcome: 'defer',
    rationale: 'Synthetic rationale',
    note: 'Synthetic private note',
    updatedAt: '2026-12-14T08:00:00Z',
  });
  planningRevision = 3;
  const { PlanningProvider, PlanningControls, PlanningItemEditor } = await load();
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningControls />
      <PlanningItemEditor itemKey="decision:PA-002" kind="decision" />
    </PlanningProvider>,
  );
  // An unsaved draft on another record is never exported.
  fireEvent.change(await screen.findByRole('combobox', { name: 'Draft outcome' }), { target: { value: 'reject' } });
  const before = backend.rpc.mock.calls.length;
  fireEvent.click(screen.getByRole('button', { name: 'Export confirmed planning' }));
  await waitFor(() =>
    expect(screen.getAllByRole('status').map((status) => status.textContent)).toContain(
      `Exported confirmed records 1 · ${revision} · Planning revision 3`,
    ),
  );
  expect(backend.rpc.mock.calls.length).toBe(before);
  expect(fetch).not.toHaveBeenCalled();
  expect(click).toHaveBeenCalledTimes(1);
  const anchor = click.mock.contexts[0] as HTMLAnchorElement;
  expect(anchor.download).toBe(`ritm-planning-${revision.slice(0, 12)}-r3.json`);
  const text = await (blobs[0] as Blob).text();
  const value = JSON.parse(text) as {
    sourceSha: string;
    records: { key: string; rationale: string; governance: string }[];
  };
  expect(value.sourceSha).toBe(revision);
  expect(value.records).toEqual([
    expect.objectContaining({ key: decision, rationale: 'Synthetic rationale', governance: 'owner-confirmed' }),
  ]);
  expect(text).not.toContain('Synthetic private note');
});

test('DP-03 WS-T-13 WS-T-13-01 WS-T-13-03 the owner selects the records to export: all by default, a deselected record is absent, nothing selected disables export with a reason', async () => {
  const blobs: Blob[] = [];
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:x'),
      revokeObjectURL: () => undefined,
    }),
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  for (const [key, rationale] of [
    [decision, 'Synthetic one'],
    ['decision:PA-002', 'Synthetic two'],
  ] as const) {
    rows.set(key, {
      key,
      revision: 1,
      priority: null,
      outcome: 'discuss',
      rationale,
      note: null,
      updatedAt: '2026-12-14T08:00:00Z',
    });
  }
  planningRevision = 2;
  const { PlanningProvider, PlanningControls } = await load();
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningControls />
    </PlanningProvider>,
  );
  const group = await screen.findByRole('group', { name: 'Records to export · 2 / 2' });
  const boxes = within(group).getAllByRole<HTMLInputElement>('checkbox');
  expect(boxes.map((box) => [box.closest('label')?.textContent, box.checked])).toEqual([
    ['PA-001', true],
    ['PA-002', true],
  ]);
  const exportButton = screen.getByRole<HTMLButtonElement>('button', { name: 'Export confirmed planning' });
  fireEvent.click(within(group).getByRole('checkbox', { name: 'PA-002' }));
  expect(screen.getByRole('group', { name: 'Records to export · 1 / 2' })).toBeTruthy();
  fireEvent.click(exportButton);
  await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
  const text = await (blobs[0] as Blob).text();
  const value = JSON.parse(text) as { sourceSha: string; formatVersion: number; records: { key: string }[] };
  expect(value.sourceSha).toBe(revision);
  expect(value.formatVersion).toBe(1);
  expect(value.records.map(({ key }) => key)).toEqual([decision]);
  expect(text).not.toContain('decision:PA-002');
  expect(text).not.toContain('Synthetic two');

  fireEvent.click(within(group).getByRole('button', { name: 'Select none' }));
  expect(exportButton.disabled).toBe(true);
  const reason = screen.getByText('Select at least one record to export.');
  expect(exportButton.getAttribute('aria-describedby')).toBe(reason.id);
  fireEvent.click(within(group).getByRole('button', { name: 'Select all' }));
  expect(exportButton.disabled).toBe(false);
  expect(exportButton.getAttribute('aria-describedby')).toBeNull();
});

test('DP-03 WS-T-13 with no confirmed record the export is disabled and says why', async () => {
  const { PlanningProvider, PlanningControls } = await load();
  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningControls />
    </PlanningProvider>,
  );
  const exportButton = await screen.findByRole<HTMLButtonElement>('button', { name: 'Export confirmed planning' });
  expect(exportButton.disabled).toBe(true);
  expect(screen.getByText('There are no confirmed records to export for this source revision.').id).toBe(
    exportButton.getAttribute('aria-describedby'),
  );
  expect(screen.queryByRole('checkbox')).toBeNull();
});
