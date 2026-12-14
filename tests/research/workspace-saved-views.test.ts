// WS-15 saved views and synchronized preferences: WS-T-15, WS-T-15-01, WS-T-15-02, WS-T-15-03 at unit and
// integration level (model, gateway and store against the in-memory backend double). The SQL half is
// supabase/tests/workspace_saved_views.sql; the jsdom half is tests/ui/dashboard/workspace-saved-views.test.tsx.
import { describe, expect, it, vi } from 'vitest';
import type { BackendClient } from '../../docs/research/dashboard/app/src/network.ts';
import { SavedViewStore } from '../../docs/research/dashboard/app/src/savedViewStore.ts';
import {
  ViewError,
  captureView,
  queryVersion,
  restoreView,
  savedViewGateway,
  viewColumns,
} from '../../docs/research/dashboard/app/src/savedViews.ts';
import { savedViewBackend } from './saved-view-backend.ts';

type Backend = ReturnType<typeof savedViewBackend>;
const asClient = (client: ReturnType<Backend['client']>) => client as unknown as Pick<BackendClient, 'rpc'>;

async function session(backend: Backend, subject?: string) {
  const store = new SavedViewStore(savedViewGateway(asClient(backend.client(subject))), () => true);
  store.setScope(subject ?? 'synthetic-owner');
  await vi.waitFor(() => expect(store.getSnapshot().phase).not.toBe('loading'));
  return store;
}

function one<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('expected a saved view');
  return value;
}

const query =
  'kind=decision&priority=high&priority=unknown&q=consent&sort=impact%3Adesc&sort=id%3Aasc&group=domain&then=readiness&col=priority&col=readiness';

describe('WS-15 saved views', () => {
  it('WS-T-15-01 captures filters, sorts, grouping and columns and restores the same URL state', () => {
    const params = new URLSearchParams(`${query}&item=decision%3APA-001`);
    const captured = captureView(params);
    expect(captured.queryVersion).toBe(queryVersion);
    expect(captured.query).toEqual({
      kind: ['decision'],
      priority: ['high', 'unknown'],
      q: ['consent'],
      sort: ['impact:desc', 'id:asc'],
      group: ['domain'],
      then: ['readiness'],
      col: ['priority', 'readiness'],
    });
    // The open drawer is navigation, not part of a view.
    expect(captured.query).not.toHaveProperty('item');
    const restored = restoreView(captured);
    expect(restored.suspended).toEqual([]);
    expect(restored.params.toString()).toBe(new URLSearchParams(query).toString());
    expect(viewColumns(restored.params)).toEqual(['priority', 'readiness']);
  });

  it('WS-T-15-03 shows unknown fields and values as suspended and never applies them', () => {
    const restored = restoreView({
      queryVersion,
      query: {
        kind: ['task'],
        owner: ['someone'],
        sort: ['id:asc', 'velocity:desc', 'id'],
        group: ['domain', 'scope'],
        then: ['team'],
        col: ['priority', 'assignee'],
        item: ['task:PT-001'],
      },
    });
    expect(restored.params.toString()).toBe('kind=task&sort=id%3Aasc&group=domain&col=priority');
    expect(restored.suspended).toEqual([
      { key: 'owner', values: ['someone'], reason: 'unknownField' },
      { key: 'sort', values: ['velocity:desc', 'id'], reason: 'unknownValue' },
      { key: 'group', values: ['scope'], reason: 'unknownValue' },
      { key: 'then', values: ['team'], reason: 'unknownValue' },
      { key: 'col', values: ['assignee'], reason: 'unknownValue' },
      { key: 'item', values: ['task:PT-001'], reason: 'unknownField' },
    ]);
  });

  it('WS-T-15-03 suspends every field of a view saved under another query version', () => {
    for (const version of [queryVersion + 1, 0]) {
      const restored = restoreView({ queryVersion: version, query: { kind: ['decision'], sort: ['id:asc'] } });
      expect(restored.params.toString()).toBe('');
      expect(restored.suspended.map(({ key, reason }) => `${key}:${reason}`)).toEqual([
        'kind:unsupportedVersion',
        'sort:unsupportedVersion',
      ]);
    }
  });

  it('WS-T-15-03 keeps a stored obsolete field on the server: the store never rewrites a view it only read', async () => {
    const backend = savedViewBackend();
    backend.seed({
      id: '00000000-0000-4000-8000-0000000000f1',
      kind: 'view',
      name: 'Older client',
      queryVersion,
      query: { kind: ['decision'], owner: ['someone'] },
      density: 'compact',
      preferences: { legacy: true },
      revision: 1,
    });
    const store = await session(backend);
    const [view] = store.getSnapshot().views;
    expect(view?.query).toEqual({ kind: ['decision'], owner: ['someone'] });
    expect(view?.preferences).toEqual({ legacy: true });
    expect(backend.calls.map((call) => call.name)).toEqual(['workspace_list_views']);
  });

  it('WS-T-15-01 saves a view to the server and restores it in a second session', async () => {
    const backend = savedViewBackend();
    const first = await session(backend);
    expect(await first.create('  Consent decisions  ', new URLSearchParams(query), 'compact')).toBe(true);
    expect(first.getSnapshot()).toMatchObject({ phase: 'ready', confirmed: 'saved' });
    const second = await session(backend);
    const [view] = second.getSnapshot().views;
    expect(view).toMatchObject({ name: 'Consent decisions', queryVersion, density: 'compact', revision: 1 });
    expect(restoreView(one(view)).params.toString()).toBe(new URLSearchParams(query).toString());
  });

  it('WS-T-15-02 synchronizes the density preference between two sessions of the owner', async () => {
    const backend = savedViewBackend();
    const phone = await session(backend);
    const laptop = await session(backend);
    expect(phone.getSnapshot().preferences).toBeUndefined();
    expect(await phone.setDensity('compact')).toBe(true);
    expect(phone.getSnapshot().preferences?.density).toBe('compact');
    await laptop.refresh();
    expect(laptop.getSnapshot().preferences?.density).toBe('compact');
    expect(await laptop.setDensity('comfortable')).toBe(true);
    await phone.refresh();
    expect(phone.getSnapshot().preferences).toMatchObject({ density: 'comfortable', revision: 2 });
  });

  it('WS-T-15-02 a density change from a stale session is a conflict that shows the latest value, never a merge', async () => {
    const backend = savedViewBackend();
    const phone = await session(backend);
    const laptop = await session(backend);
    await phone.setDensity('compact');
    await laptop.refresh();
    await phone.setDensity('comfortable');
    // The laptop still holds revision 1.
    expect(await laptop.setDensity('compact')).toBe(false);
    expect(laptop.getSnapshot()).toMatchObject({ phase: 'ready', issue: 'stale_revision' });
    expect(laptop.getSnapshot().preferences).toMatchObject({ density: 'comfortable', revision: 2 });
  });

  it('WS-T-15-02 two first density saves on two devices keep one preferences row', async () => {
    const backend = savedViewBackend();
    const phone = await session(backend);
    const laptop = await session(backend);
    await phone.setDensity('compact');
    expect(await laptop.setDensity('comfortable')).toBe(false);
    expect(laptop.getSnapshot()).toMatchObject({ issue: 'stale_revision', preferences: { density: 'compact' } });
    expect([...backend.rows.values()].filter((row) => row.kind === 'preferences')).toHaveLength(1);
  });

  it('WS-T-15 conflicts, deletion and duplicate names are typed and explicit', async () => {
    const backend = savedViewBackend();
    const first = await session(backend);
    const second = await session(backend);
    await first.create('Blocked', new URLSearchParams('readiness=blocked'), 'comfortable');
    await second.refresh();
    const [view] = first.getSnapshot().views;
    expect(await first.update(one(view), new URLSearchParams('readiness=blocked&kind=task'), 'compact')).toBe(true);
    // The second session updates from revision 1: the server refuses and the latest value is shown.
    expect(await second.update(one(second.getSnapshot().views[0]), new URLSearchParams(''), 'compact')).toBe(false);
    expect(second.getSnapshot()).toMatchObject({ issue: 'stale_revision' });
    expect(second.getSnapshot().views[0]?.query).toEqual({ readiness: ['blocked'], kind: ['task'] });
    expect(await second.create('blocked', new URLSearchParams(''), 'compact')).toBe(false);
    expect(second.getSnapshot().issue).toBe('duplicate_name');
    expect(await first.remove(one(first.getSnapshot().views[0]))).toBe(true);
    expect(first.getSnapshot()).toMatchObject({ confirmed: 'deleted', views: [] });
    expect(await second.update(one(second.getSnapshot().views[0]), new URLSearchParams(''), 'compact')).toBe(false);
    // Deleted elsewhere: the server refuses the old revision and the reloaded list no longer shows the view.
    expect(second.getSnapshot()).toMatchObject({ phase: 'ready', issue: 'stale_revision', views: [] });
  });

  it('WS-T-15 retries an unconfirmed save with the same operation and request', async () => {
    const backend = savedViewBackend();
    const client = backend.client();
    const rpc = vi.fn(client.rpc);
    rpc.mockImplementationOnce(client.rpc).mockResolvedValueOnce({
      data: null,
      error: { code: 'FETCH', message: 'network' },
      status: 0,
    });
    const store = new SavedViewStore(savedViewGateway(asClient({ rpc })), () => true);
    store.setScope('synthetic-owner');
    await vi.waitFor(() => expect(store.getSnapshot().phase).toBe('ready'));
    expect(await store.create('Tasks', new URLSearchParams('kind=task'), 'comfortable')).toBe(false);
    expect(store.getSnapshot()).toMatchObject({ issue: 'unconfirmed', retry: true });
    expect(await store.runPending()).toBe(true);
    const saves = rpc.mock.calls.filter(([name]) => name === 'workspace_save_view');
    expect(saves).toHaveLength(2);
    expect(saves[0]).toEqual(saves[1]);
    expect(store.getSnapshot().views.map((view) => view.name)).toEqual(['Tasks']);
  });

  it('WS-T-15 denies a stranger and a revoked owner without showing any view', async () => {
    const backend = savedViewBackend();
    const owner = await session(backend);
    await owner.create('Mine', new URLSearchParams('kind=risk'), 'compact');
    const stranger = await session(backend, 'synthetic-stranger');
    expect(stranger.getSnapshot()).toMatchObject({ phase: 'unavailable', issue: 'denied', views: [] });
    backend.revoke();
    await owner.refresh();
    expect(owner.getSnapshot()).toMatchObject({ phase: 'unavailable', issue: 'denied', views: [] });
  });

  it('WS-T-15 maps every server refusal to a typed issue', async () => {
    const cases = [
      [{ code: '42501', message: 'Workspace access denied' }, 403, 'denied'],
      [{ code: '22023', message: 'stale_revision' }, 400, 'stale_revision'],
      [{ code: '22023', message: 'duplicate_name' }, 400, 'duplicate_name'],
      [{ code: '22023', message: 'operation_conflict' }, 400, 'operation_conflict'],
      [{ code: '22023', message: 'invalid_key' }, 400, 'archived'],
      [{ code: '22023', message: 'invalid_view' }, 400, 'invalid_request'],
      [{ code: '57014', message: 'canceling statement' }, 500, 'unconfirmed'],
    ] as const;
    for (const [error, status, issue] of cases) {
      const rpc = vi.fn().mockResolvedValue({ data: null, error, status });
      await expect(
        savedViewGateway(asClient({ rpc })).save('op', 'id', 0, {
          kind: 'preferences',
          density: 'compact',
          preferences: {},
        }),
      ).rejects.toEqual(new ViewError(issue));
    }
  });

  it('WS-T-15 rejects a malformed server response instead of showing it', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { asOf: '2026-12-14T09:00:00Z', views: [{ id: 'x', kind: 'view', density: 'tiny' }] },
      error: null,
      status: 200,
    });
    await expect(savedViewGateway(asClient({ rpc })).list()).rejects.toEqual(new ViewError('unconfirmed'));
  });
});
