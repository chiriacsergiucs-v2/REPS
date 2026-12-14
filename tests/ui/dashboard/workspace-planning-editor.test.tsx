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
  // G-126: the editor in its conflict state (a newer confirmed value than the draft's base) has no WCAG 2.2 A or AA
  // violation the AccessLint engine finds in jsdom.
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

  const { container } = render(
    <PlanningProvider head={revision.slice(0, 7)}>
      <PlanningItemEditor itemKey={key} kind="decision" />
    </PlanningProvider>,
  );
  const keep = await screen.findByRole('button', { name: 'Keep my planning for the updated source' });
  // G-126: the reconcile state (the source changed under a saved record) has no AccessLint violation.
  expect(container).toBeAccessible();
  fireEvent.click(keep);
  await waitFor(() =>
    expect(backend.rpc).toHaveBeenCalledWith(
      'workspace_reconcile_planning',
      expect.objectContaining({ p_version: 1, p_source_sha: revision, p_key: key }),
    ),
  );
  const field = await screen.findByRole('textbox', { name: 'Draft rationale' });
  expect((field as HTMLTextAreaElement).value).toBe('Kept rationale');
});

// G-126: the other states of the planning editor, each scanned with the AccessLint matcher (WCAG 2.2 A and AA, jsdom).
const stateKey = 'decision:PA-001';
const stateRevision = 'a'.repeat(40);
const confirmedRow = {
  key: stateKey,
  revision: 2,
  priority: 'medium',
  outcome: 'discuss',
  rationale: 'Confirmed rationale',
  note: null,
  updatedAt: '2026-12-13T00:00:00Z',
};
const read = (items: object[], reconciliationKeys: string[] = []) => ({
  data: { revision: stateRevision, planningRevision: 2, asOf: confirmedRow.updatedAt, items, reconciliationKeys },
  status: 200,
  error: null,
});
const states: [string, (name: string) => Promise<unknown>, () => Promise<unknown>][] = [
  [
    'loading (the read never answers; the editor renders nothing yet)',
    () => new Promise(() => undefined),
    async () => undefined,
  ],
  [
    'error (the server does not confirm the read)',
    async () => ({ data: null, status: 500, error: { code: 'XX000', message: 'failed' } }),
    () => screen.findByText('The server did not confirm the request.'),
  ],
  [
    'empty (no confirmed record for the item)',
    async () => read([]),
    () => screen.findByText('The server holds no confirmed record for this item.'),
  ],
  ['populated (a confirmed record)', async () => read([confirmedRow]), () => screen.findByText(/Confirmed rationale/)],
  [
    'archived (the reconciled record left the source)',
    async (name) =>
      name === 'workspace_reconcile_planning'
        ? { data: null, status: 400, error: { code: '22023', message: 'invalid_key' } }
        : read([], [stateKey]),
    async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Keep my planning for the updated source' }));
      return screen.findByText(/no longer in the current source/);
    },
  ],
];

test.each(states)('G-126 the planning editor, %s, has no AccessLint violation', async (_state, rpc, ready) => {
  vi.stubEnv('VITE_WORKSPACE_API_URL', 'http://localhost:54321');
  vi.stubEnv('VITE_WORKSPACE_PUBLISHABLE_KEY', 'local-test-publishable-key');
  const { PlanningProvider, PlanningItemEditor } =
    await import('../../../docs/research/dashboard/app/src/planning.tsx');
  backend.loadSnapshot.mockResolvedValue({
    schemaVersion: 1,
    revision: stateRevision,
    items: [
      {
        key: stateKey,
        sourceId: 'PA-001',
        kind: 'decision',
        title: 'Decision',
        raw: { id: 'PA-001' },
        provenance: {
          sourceId: 'PA-001',
          revision: stateRevision,
          paths: ['docs/source.md'],
          fingerprint: 'b'.repeat(64),
        },
        verificationFlags: 0,
        relationships: [],
      },
    ],
    queue: [],
  });
  backend.rpc.mockImplementation(rpc);
  const { container } = render(
    <PlanningProvider head={stateRevision.slice(0, 7)}>
      <PlanningItemEditor itemKey={stateKey} kind="decision" />
    </PlanningProvider>,
  );
  await waitFor(() => expect(backend.rpc).toHaveBeenCalled());
  await ready();
  expect(container).toBeAccessible();
});
