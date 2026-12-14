import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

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
    },
  }),
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.clearAllMocks();
});

test('DP-01 shows the latest value and rebases only the fields edited by the owner', async () => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  const { PlanningProvider, PlanningItemEditor } =
    await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const revision = 'a'.repeat(40);
  const key = 'decision:PA-001';
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision,
    items: [
      {
        key,
        sourceId: 'PA-001',
        kind: 'decision',
        title: 'Decision',
        raw: { id: 'PA-001' },
        provenance: { sourceId: 'PA-001', revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
        verificationFlags: 0,
        relationships: [],
      },
    ],
    queue: [],
  });
  const timestamp = '2026-12-13T00:00:00Z';
  let row = {
    key,
    revision: 1,
    priority: 'medium',
    outcome: 'discuss',
    rationale: 'Original rationale',
    note: 'Unchanged note',
    updatedAt: timestamp,
  };
  backend.rpc.mockImplementation(async (name: string) => {
    if (name === 'workspace_mutate_planning') {
      row = { ...row, revision: 3, rationale: 'Owner draft' };
      return { data: { revision, planningRevision: 3, item: row }, status: 200, error: null };
    }
    return {
      data: { revision, planningRevision: row.revision, asOf: timestamp, items: [row], reconciliationKeys: [] },
      status: 200,
      error: null,
    };
  });

  const { container } = render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningItemEditor itemKey={key} kind="decision" />
    </PlanningProvider>,
  );
  const field = await screen.findByRole('textbox', { name: 'Draft rationale' });
  fireEvent.change(field, { target: { value: 'Owner draft' } });
  row = { ...row, revision: 2, priority: 'high', rationale: 'New confirmed rationale' };
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });

  expect(await screen.findByText(/New confirmed rationale/)).toBeTruthy();
  // G-126: the editor in its reconcile state has no WCAG 2.2 A or AA violation the AccessLint engine finds in jsdom.
  expect(container).toBeAccessible();
  const save = screen.getByRole<HTMLButtonElement>('button', { name: 'Save planning' });
  expect(save.disabled).toBe(true);
  expect((field as HTMLTextAreaElement).value).toBe('Owner draft');
  fireEvent.click(screen.getByRole('button', { name: 'Keep my changes on the latest revision' }));
  fireEvent.click(save);
  await waitFor(() =>
    expect(backend.rpc).toHaveBeenCalledWith(
      'workspace_mutate_planning',
      expect.objectContaining({
        p_source_sha: revision,
        p_key: key,
        p_expected_revision: 2,
        p_patch: { rationale: 'Owner draft' },
      }),
    ),
  );
  await waitFor(() => expect(save.disabled).toBe(true));
  expect((screen.getByRole('combobox', { name: 'Business priority' }) as HTMLSelectElement).value).toBe('high');
});

test('DP-01 offers reconciliation for a record whose source changed, then shows its saved values', async () => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  const { PlanningProvider, PlanningItemEditor } =
    await import('../../../docs/research/dashboard/app/src/planning.tsx');
  const revision = 'a'.repeat(40);
  const key = 'decision:PA-001';
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision,
    items: [
      {
        key,
        sourceId: 'PA-001',
        kind: 'decision',
        title: 'Decision',
        raw: { id: 'PA-001' },
        provenance: { sourceId: 'PA-001', revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
        verificationFlags: 0,
        relationships: [],
      },
    ],
    queue: [],
  });
  const timestamp = '2026-12-13T00:00:00Z';
  const row = {
    key,
    revision: 4,
    priority: 'high',
    outcome: 'discuss',
    rationale: 'Kept rationale',
    note: null,
    updatedAt: timestamp,
  };
  let reconciled = false;
  backend.rpc.mockImplementation(async (name: string) => {
    if (name === 'workspace_reconcile_planning') {
      reconciled = true;
      return { data: { revision, planningRevision: 4, item: row }, status: 200, error: null };
    }
    return {
      data: reconciled
        ? { revision, planningRevision: 4, asOf: timestamp, items: [row], reconciliationKeys: [] }
        : { revision, planningRevision: 3, asOf: timestamp, items: [], reconciliationKeys: [key] },
      status: 200,
      error: null,
    };
  });

  render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningItemEditor itemKey={key} kind="decision" />
    </PlanningProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Keep my planning for the updated source' }));
  await waitFor(() =>
    expect(backend.rpc).toHaveBeenCalledWith(
      'workspace_reconcile_planning',
      expect.objectContaining({ p_version: 1, p_source_sha: revision, p_key: key }),
    ),
  );
  const field = await screen.findByRole('textbox', { name: 'Draft rationale' });
  expect((field as HTMLTextAreaElement).value).toBe('Kept rationale');
});
