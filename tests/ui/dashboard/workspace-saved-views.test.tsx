// WS-15 saved views and synchronized density in the Workspace toolbar (WS-T-15, WS-T-15-01, WS-T-15-02,
// WS-T-15-03, jsdom half). The backend is the in-memory saved-view double (tests/research/saved-view-backend.ts) next
// to an empty planning read; it stands in for the private planning API contract and carries no authority.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { savedViewBackend } from '../../research/saved-view-backend.ts';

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

function sourceItem(kind: string, sourceId: string) {
  return {
    key: `${kind}:${sourceId}`,
    sourceId,
    kind,
    title: `Title ${sourceId}`,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: [],
  };
}

let views: ReturnType<typeof savedViewBackend>;

beforeEach(() => {
  views = savedViewBackend();
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision,
    items: [sourceItem('decision', 'PA-001'), sourceItem('task', 'PT-001')],
    queue: [],
  });
  const viewClient = views.client();
  backend.rpc.mockImplementation(async (name: string, args: Record<string, unknown>) => {
    if (name === 'workspace_list_views' || name === 'workspace_save_view') return viewClient.rpc(name, args);
    return {
      data: { revision, planningRevision: 0, asOf: '2026-12-14T10:00:00Z', items: [], reconciliationKeys: [] },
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
  window.history.replaceState(null, '', '#/');
});

async function connected() {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  const { PlanningProvider } = await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  const result = render(
    <PlanningProvider head={head}>
      <Workspace />
    </PlanningProvider>,
  );
  const group = await screen.findByRole('group', { name: 'Saved views' });
  await within(group).findByRole('combobox', { name: 'Saved view' });
  return { ...result, group };
}

const layout = (container: HTMLElement) => container.querySelector('.workspace-layout');

test('WS-T-15-01 saves filters, sort, grouping and columns, then restores them into the Workspace URL', async () => {
  window.history.replaceState(null, '', '#/workspace?kind=decision&sort=id%3Adesc&group=readiness&col=priority');
  const { group, container } = await connected();
  expect(await screen.findByText(/^Business priority: /)).toBeTruthy();
  fireEvent.change(within(group).getByRole('textbox', { name: 'New view name' }), {
    target: { value: 'Decisions by readiness' },
  });
  fireEvent.click(within(group).getByRole('button', { name: 'Save as new view' }));
  expect(await within(group).findByText('The server saved the view.')).toBeTruthy();
  const [saved] = [...views.rows.values()];
  expect(saved).toMatchObject({
    name: 'Decisions by readiness',
    queryVersion: 1,
    query: { kind: ['decision'], sort: ['id:desc'], group: ['readiness'], col: ['priority'] },
    density: 'comfortable',
  });

  await act(async () => {
    window.location.assign('#/workspace');
  });
  await waitFor(() => expect(screen.queryByText(/^Business priority: /)).toBeNull());
  fireEvent.change(within(group).getByRole('combobox', { name: 'Saved view' }), { target: { value: saved?.id } });
  await act(async () => {
    fireEvent.click(within(group).getByRole('button', { name: 'Apply view' }));
  });
  await waitFor(() =>
    expect(new URLSearchParams(window.location.hash.split('?')[1]).toString()).toBe(
      'kind=decision&sort=id%3Adesc&group=readiness&col=priority',
    ),
  );
  expect(await screen.findByText(/^Business priority: /)).toBeTruthy();
  // G-126: the toolbar with its saved-view controls has no WCAG 2.2 A or AA violation AccessLint finds in jsdom.
  expect(container).toBeAccessible();
  expect(layout(container)?.getAttribute('data-density')).toBe('comfortable');
});

test('WS-T-15-02 a density choice is shown once the server confirms it and is restored in another session', async () => {
  window.history.replaceState(null, '', '#/workspace');
  const first = await connected();
  expect(layout(first.container)?.getAttribute('data-density')).toBe('comfortable');
  expect(within(first.group).getByText('Density is synchronized across your signed-in sessions.')).toBeTruthy();
  fireEvent.click(within(first.group).getByRole('radio', { name: 'Compact' }));
  expect(await within(first.group).findByText('The server saved the density for all your sessions.')).toBeTruthy();
  expect(layout(first.container)?.getAttribute('data-density')).toBe('compact');
  first.unmount();
  vi.resetModules();

  // A second session (another device) of the same owner starts from the synchronized preference.
  const second = await connected();
  await waitFor(() => expect(layout(second.container)?.getAttribute('data-density')).toBe('compact'));
  expect((within(second.group).getByRole('radio', { name: 'Compact' }) as HTMLInputElement).checked).toBe(true);
});

test('WS-T-15-03 a saved view with obsolete fields applies the known ones and lists the rest as not applied', async () => {
  views.seed({
    id: '00000000-0000-4000-8000-0000000000f1',
    kind: 'view',
    name: 'Older layout',
    queryVersion: 1,
    query: { kind: ['task'], owner: ['someone'], sort: ['velocity:desc'], col: ['readiness'] },
    density: 'compact',
    preferences: {},
    revision: 1,
  });
  window.history.replaceState(null, '', '#/workspace');
  const { group, container } = await connected();
  fireEvent.change(within(group).getByRole('combobox', { name: 'Saved view' }), {
    target: { value: '00000000-0000-4000-8000-0000000000f1' },
  });
  // The original cannot be overwritten from here, so nothing it holds is dropped.
  expect(
    (within(group).getByRole('button', { name: 'Update with current filters' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(within(group).getByText(/Save it as a new view to keep the original unchanged/)).toBeTruthy();
  await act(async () => {
    fireEvent.click(within(group).getByRole('button', { name: 'Apply view' }));
  });
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toContain('Fields not applied from saved view · Older layout');
  expect(within(alert).getByText('owner').closest('li')?.textContent).toBe('owner = someone · unknown field');
  expect(within(alert).getByText('sort').closest('li')?.textContent).toBe('sort = velocity:desc · unknown value');
  await waitFor(() => expect(window.location.hash).toBe('#/workspace?kind=task&col=readiness'));
  expect(layout(container)?.getAttribute('data-density')).toBe('compact');
  expect(views.calls.filter((call) => call.name === 'workspace_save_view')).toEqual([]);
  fireEvent.click(within(alert).getByRole('button', { name: 'Dismiss message' }));
  expect(screen.queryByRole('alert')).toBeNull();
});

test('WS-T-15 the public route has no backend: saved views are unavailable and density stays on this device', async () => {
  window.history.replaceState(null, '', '#/workspace');
  const { Workspace } = await import('../../../docs/research/dashboard/app/src/views/Workspace.tsx');
  const { container } = render(<Workspace />);
  const group = await screen.findByRole('group', { name: 'Saved views' });
  expect(within(group).getByRole('status').textContent).toBe(
    'Saved views need private planning. This Workspace is read-only.',
  );
  expect(within(group).queryByRole('combobox')).toBeNull();
  expect(within(group).queryByRole('button', { name: 'Save as new view' })).toBeNull();
  await screen.findByText('Title PA-001');
  fireEvent.click(within(group).getByRole('radio', { name: 'Compact' }));
  expect(layout(container)?.getAttribute('data-density')).toBe('compact');
  expect(within(group).getByText(/applies to this device only/)).toBeTruthy();
  expect(backend.rpc).not.toHaveBeenCalled();
});
