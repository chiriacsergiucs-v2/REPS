// WS-16 bulk planning in the Workspace list (WS-T-16, WS-T-16-01 to WS-T-16-04, jsdom half). The backend is the
// in-memory planning double (tests/research/planning-backend.ts) next to an empty saved-view list; it stands in for
// the private planning API contract and carries no authority.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { planningBackend } from '../../research/planning-backend.ts';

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

function sourceItem(kind: string, sourceId: string, parent?: string) {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: `Title ${sourceId}`,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: parent
      ? [{ kind: 'part-of', sourceId: parent.split(':')[1], targetKey: parent, sourcePath: 'docs/source.md' }]
      : [],
  };
}

const items = [
  sourceItem('decision', 'PA-001'),
  sourceItem('decision', 'PA-002'),
  sourceItem('proposal', 'PF-001'),
  sourceItem('task', 'PT-001', 'proposal:PF-001'),
];
const keys = items.map(({ key }) => key);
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

async function connected(hash = '#/workspace') {
  window.history.replaceState(null, '', hash);
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  const { PlanningProvider } = await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  const result = render(
    <PlanningProvider head={head}>
      <Workspace />
    </PlanningProvider>,
  );
  const panel = await screen.findByRole('region', { name: 'Bulk planning' });
  return { ...result, panel };
}

const box = (sourceId: string) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: `Select for bulk planning · ${sourceId}` });

async function apply(panel: HTMLElement, value: string) {
  fireEvent.change(within(panel).getByRole('combobox', { name: 'New business priority' }), { target: { value } });
  fireEvent.click(within(panel).getByRole('button', { name: 'Review bulk change' }));
  const confirm = within(panel).getByRole('group', { name: 'Confirm bulk change' });
  await act(async () => {
    fireEvent.click(within(confirm).getByRole('button', { name: 'Apply to the selected records' }));
  });
  return confirm;
}

test('WS-T-16 the public route has no bulk controls and no selection', async () => {
  window.history.replaceState(null, '', '#/workspace');
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  render(<Workspace />);
  await screen.findByText('Title PA-001');
  expect(screen.queryByRole('region', { name: 'Bulk planning' })).toBeNull();
  expect(screen.queryByRole('checkbox', { name: /Select for bulk planning/ })).toBeNull();
  expect(backend.rpc).not.toHaveBeenCalled();
});

test('WS-T-16-01 sets the business priority of the selected editable records only, then clears it to unassigned', async () => {
  planning.seed({ key: 'decision:PA-001', priority: 'low', outcome: 'approve', rationale: 'Why', note: 'Private' });
  planning.reconciliation.add('decision:PA-002');
  const { panel, container } = await connected('#/workspace?col=priority');
  await waitFor(() => expect(box('PA-001')).toBeTruthy());
  fireEvent.click(box('PA-001'));
  fireEvent.click(box('PA-002'));
  expect(within(panel).getByText('Selected records · 2')).toBeTruthy();
  // The record awaiting reconciliation is named as not changeable before anything is applied.
  expect(within(panel).getByText('PA-002').closest('li')?.textContent).toBe('PA-002 · waits on reconciliation');
  const priority = within(panel).getByRole<HTMLSelectElement>('combobox', { name: 'New business priority' });
  // FLOW 03: no default value; the four priorities and clear (unassigned) only.
  expect(priority.value).toBe('');
  expect([...priority.options].map((option) => option.textContent)).toEqual([
    'Choose a priority',
    'Critical',
    'High',
    'Medium',
    'Low',
    'Clear (unassigned)',
  ]);
  expect(within(panel).getByRole<HTMLButtonElement>('button', { name: 'Review bulk change' }).disabled).toBe(true);
  const confirm = await apply(panel, 'high');
  expect(confirm.isConnected).toBe(false);
  expect(await within(panel).findByText('Confirmed 1 · conflicts 0 · failed 0 · unconfirmed 0')).toBeTruthy();
  expect(planning.mutations().map((call) => [call.args.p_key, call.args.p_patch])).toEqual([
    ['decision:PA-001', { priority: 'high' }],
  ]);
  expect(planning.rows.get('decision:PA-001')).toMatchObject({ priority: 'high', outcome: 'approve', note: 'Private' });
  // The list shows the confirmed value from the fresh read.
  await waitFor(() => expect(screen.getByText('Business priority: High')).toBeTruthy());
  expect(container).toBeAccessible();

  fireEvent.click(within(panel).getByRole('button', { name: 'Dismiss results' }));
  await apply(panel, 'unassigned');
  await waitFor(() => expect(planning.rows.get('decision:PA-001')?.priority).toBeNull());
  expect(planning.mutations().at(-1)?.args.p_patch).toEqual({ priority: null });
  // No bulk approval, deletion or mark-done control exists.
  expect(within(panel).queryByRole('button', { name: /approve|delete|done/i })).toBeNull();
});

test('WS-T-16-02 discloses selected records hidden by filters or collapsed groups before applying', async () => {
  const { panel, container } = await connected();
  await waitFor(() => expect(box('PA-001')).toBeTruthy());
  fireEvent.click(within(panel).getByRole('button', { name: 'Select all matching records (4)' }));
  expect(within(panel).getByText('Selected records · 4')).toBeTruthy();
  // The task sits in its proposal's collapsed task group.
  const hidden = within(panel).getByRole('group', { name: 'Selected records not visible in the list · 1' });
  expect(within(hidden).getByText('Inside collapsed task groups · 1')).toBeTruthy();
  fireEvent.click(within(hidden).getByRole('button', { name: 'Expand the collapsed groups' }));
  expect(within(panel).queryByRole('group', { name: /not visible in the list/ })).toBeNull();
  expect(box('PT-001').checked).toBe(true);

  // Filtering to decisions keeps the selection; the proposal and the task are now hidden by the filters.
  await act(async () => {
    window.location.assign('#/workspace?kind=decision');
  });
  const filtered = await within(panel).findByRole('group', { name: 'Selected records not visible in the list · 2' });
  expect(within(filtered).getByText('Excluded by the current filters · 2')).toBeTruthy();
  fireEvent.click(within(filtered).getByText('Show the hidden selected records'));
  expect(within(filtered).getByText('PF-001')).toBeTruthy();
  expect(within(filtered).getByText('PT-001')).toBeTruthy();
  fireEvent.change(within(panel).getByRole('combobox', { name: 'New business priority' }), {
    target: { value: 'medium' },
  });
  fireEvent.click(within(panel).getByRole('button', { name: 'Review bulk change' }));
  const confirm = within(panel).getByRole('group', { name: 'Confirm bulk change' });
  expect(confirm.textContent).toContain('Set business priority to Medium. Records to change: 4.');
  expect(confirm.textContent).toContain('Of these, not visible in the list: 2.');
  expect(container).toBeAccessible();
  fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));

  fireEvent.click(within(filtered).getByRole('button', { name: 'Remove hidden records from the selection' }));
  expect(within(panel).getByText('Selected records · 2')).toBeTruthy();
  const second = await apply(panel, 'medium');
  expect(second.isConnected).toBe(false);
  await within(panel).findByText('Confirmed 2 · conflicts 0 · failed 0 · unconfirmed 0');
  expect(planning.mutations().map((call) => call.args.p_key)).toEqual(['decision:PA-001', 'decision:PA-002']);
});

test('WS-T-16-03 reports each record: conflict with the latest value, unconfirmed with a same-operation retry; offline refuses', async () => {
  planning.seed({ key: 'decision:PA-001', priority: 'low', outcome: null, rationale: null, note: null });
  const { panel } = await connected();
  await waitFor(() => expect(box('PA-001')).toBeTruthy());
  fireEvent.click(box('PA-001'));
  fireEvent.click(box('PA-002'));
  fireEvent.click(box('PF-001'));
  // Another session changes PA-001; the answer for PA-002 is lost after the server applied it.
  planning.seed({ key: 'decision:PA-001', priority: 'critical', outcome: null, rationale: null, note: null });
  planning.state.dropAnswer.add('decision:PA-002');
  await apply(panel, 'high');
  const results = await within(panel).findByRole('list', { name: 'Bulk change results' });
  await waitFor(() =>
    expect(within(results).getByText('PA-001').closest('li')?.textContent).toBe(
      'PA-001 · Conflict: another session changed it · latest confirmed value · Critical',
    ),
  );
  expect(within(results).getByText('PA-002').closest('li')?.textContent).toBe(
    'PA-002 · Unconfirmed · The server did not confirm the request.',
  );
  expect(within(results).getByText('PF-001').closest('li')?.textContent).toBe('PF-001 · Confirmed by the server');
  expect(within(panel).getByText('Confirmed 1 · conflicts 1 · failed 0 · unconfirmed 1')).toBeTruthy();
  expect(planning.rows.get('decision:PA-001')?.priority).toBe('critical');

  const before = planning.mutations().length;
  const first = planning.mutations().find((call) => call.args.p_key === 'decision:PA-002')?.args;
  await act(async () => {
    fireEvent.click(within(panel).getByRole('button', { name: 'Retry unconfirmed records with the same operations' }));
  });
  await within(panel).findByText('Confirmed 2 · conflicts 1 · failed 0 · unconfirmed 0');
  expect(
    planning
      .mutations()
      .slice(before)
      .map((call) => call.args),
  ).toEqual([first]);

  // Offline: nothing is sent and the refusal is announced.
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent.click(within(panel).getByRole('button', { name: 'Dismiss results' }));
  const sent = planning.mutations().length;
  await apply(panel, 'low');
  expect(within(panel).getByText('You are offline. Nothing was sent; bulk changes need a connection.')).toBeTruthy();
  expect(planning.mutations().length).toBe(sent);
});

test('WS-T-16-04 exports the selected server-confirmed records through the WS-13 export', async () => {
  const blobs: Blob[] = [];
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: (blob: Blob) => (blobs.push(blob), 'blob:x'),
      revokeObjectURL: () => undefined,
    }),
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  planning.seed({ key: 'decision:PA-001', priority: 'high', outcome: 'defer', rationale: 'Why', note: 'Private' });
  planning.seed({ key: 'decision:PA-002', priority: 'low', outcome: null, rationale: null, note: null });
  const { panel } = await connected();
  await waitFor(() => expect(box('PA-001')).toBeTruthy());
  const exportButton = within(panel).getByRole<HTMLButtonElement>('button', {
    name: 'Export selected confirmed records (0)',
  });
  expect(exportButton.disabled).toBe(true);
  fireEvent.click(box('PA-001'));
  fireEvent.click(box('PF-001'));
  expect(within(panel).getByText('Selected records without a confirmed record are not exported: 1.')).toBeTruthy();
  const reads = planning.calls.length;
  fireEvent.click(within(panel).getByRole('button', { name: 'Export selected confirmed records (1)' }));
  expect(
    await within(panel).findByText(`Exported confirmed records 1 · ${revision} · Planning revision 2`),
  ).toBeTruthy();
  expect(planning.calls.length).toBe(reads);
  expect(click).toHaveBeenCalledTimes(1);
  const value = JSON.parse(await (blobs[0] as Blob).text()) as { records: { key: string; priority: string }[] };
  expect(value.records.map((record) => [record.key, record.priority])).toEqual([['decision:PA-001', 'high']]);
  expect(JSON.stringify(value)).not.toContain('Private');
});
