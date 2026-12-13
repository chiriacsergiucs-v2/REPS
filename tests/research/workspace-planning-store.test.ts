import { describe, expect, it, vi } from 'vitest';
import {
  PlanningError,
  type PlanningGateway,
  type PlanningSnapshot,
} from '../../docs/research/dashboard/app/src/planningGateway.ts';
import { PlanningStore } from '../../docs/research/dashboard/app/src/planningStore.ts';

const revision = 'a'.repeat(40);
const key = 'decision:PA-001';
const scope = { subject: 'synthetic-owner', revision, keys: [key] };
const empty: PlanningSnapshot = {
  revision,
  planningRevision: 0,
  asOf: 0,
  items: new Map(),
  reconciliationKeys: new Set(),
};
const row = { key, revision: 1, priority: 'high' as const, outcome: null, rationale: null, note: null, updatedAt: 1 };
const saved: PlanningSnapshot = { ...empty, planningRevision: 1, items: new Map([[key, row]]) };

function setup(read = vi.fn<PlanningGateway['read']>().mockResolvedValue(empty)) {
  const gateway = {
    read,
    save: vi.fn<PlanningGateway['save']>().mockResolvedValue(undefined),
    reconcile: vi.fn<PlanningGateway['reconcile']>().mockResolvedValue(undefined),
    preview: vi.fn<PlanningGateway['preview']>().mockResolvedValue({ confirmation: 'c'.repeat(64), records: [] }),
    import: vi.fn<PlanningGateway['import']>().mockResolvedValue({ imported: 1, quarantined: 1 }),
  };
  return { gateway, store: new PlanningStore(gateway) };
}
async function allow(store: PlanningStore) {
  store.setScope(scope);
  await vi.waitFor(() => expect(store.getSnapshot().phase).toBe('ready'));
}

describe('DP-01 shared planning store', () => {
  it('WS-T-04-01 displays only server-confirmed rows to subscribers', async () => {
    const { gateway, store } = setup();
    await allow(store);
    const notified = vi.fn();
    const unsubscribe = store.subscribe(notified);
    let resolve: (() => void) | undefined;
    gateway.save.mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    gateway.read.mockResolvedValue(saved);
    const command = store.save(key, { priority: 'high' });
    expect(store.getSnapshot().snapshot?.items.size).toBe(0);
    expect(store.getSnapshot().busy).toBe(true);
    resolve?.();
    expect(await command).toBe(true);
    expect(store.getSnapshot().snapshot?.items.get(key)).toEqual(row);
    expect(notified).toHaveBeenCalled();
    unsubscribe();
  });

  it('WS-T-04-02 replays an unconfirmed command with its original operation and base revision', async () => {
    const { gateway, store } = setup();
    await allow(store);
    gateway.save.mockRejectedValueOnce(new PlanningError('unconfirmed'));
    await store.save(key, { priority: 'high' });
    expect(store.getSnapshot()).toMatchObject({ phase: 'unavailable', issue: 'unconfirmed', retry: true });
    expect(store.getSnapshot().snapshot).toBeUndefined();
    gateway.read.mockResolvedValue(saved);
    expect(await store.runPending()).toBe(true);
    expect(gateway.save.mock.calls[0]).toEqual(gateway.save.mock.calls[1]);
    expect(store.getSnapshot().snapshot?.items.get(key)).toEqual(row);
  });

  it('WS-T-04-03 keeps a stale edit from overwriting the newer confirmed revision', async () => {
    const { gateway, store } = setup();
    await allow(store);
    gateway.read.mockResolvedValue(saved);
    await store.refresh();
    gateway.save.mockRejectedValueOnce(new PlanningError('stale_revision'));
    expect(await store.save(key, { priority: 'low' }, 0)).toBe(false);
    expect(gateway.save).toHaveBeenCalledWith(revision, expect.any(String), key, 0, { priority: 'low' });
    expect(store.getSnapshot()).toMatchObject({ phase: 'ready', issue: 'stale_revision' });
    expect(store.getSnapshot().snapshot?.items.get(key)?.priority).toBe('high');
  });

  it('WS-T-04-04 discards an in-flight authorized response after logout and clears denied reads', async () => {
    const { gateway, store } = setup();
    await allow(store);
    let resolve: ((value: PlanningSnapshot) => void) | undefined;
    gateway.read.mockImplementationOnce(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const refresh = store.refresh();
    store.setScope();
    resolve?.(saved);
    await refresh;
    expect(store.getSnapshot()).toEqual({ phase: 'signed-out' });
    await allow(store);
    gateway.read.mockRejectedValueOnce(new PlanningError('denied'));
    await store.refresh();
    expect(store.getSnapshot()).toEqual({ phase: 'unavailable', issue: 'denied', retry: false });
  });

  it('WS-T-SYNC-01 distinguishes a known offline refusal from an unconfirmed request', async () => {
    const { gateway } = setup();
    const online = vi.fn().mockReturnValue(true);
    const store = new PlanningStore(gateway, online);
    await allow(store);
    online.mockReturnValue(false);
    expect(await store.save(key, { priority: 'high' })).toBe(false);
    expect(gateway.save).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toEqual({ phase: 'unavailable', issue: 'offline', retry: false });
  });

  it('discards a delayed legacy file read after an owner session change', async () => {
    const { gateway, store } = setup();
    await allow(store);
    let resolve: ((bytes: ArrayBuffer) => void) | undefined;
    const pending = store.previewFile({
      size: 2,
      arrayBuffer: () =>
        new Promise((done) => {
          resolve = done;
        }),
    });
    store.setScope();
    store.setScope({ ...scope, subject: 'another-owner' });
    resolve?.(new ArrayBuffer(2));
    await pending;
    expect(gateway.preview).not.toHaveBeenCalled();
  });

  it('WS-T-05-04 requires confirmation and uses the exact original bytes', async () => {
    const { gateway, store } = setup();
    await allow(store);
    const original = ' { "v": 1, "decisions": {} } ';
    await store.preview(original);
    expect(gateway.preview).toHaveBeenCalledWith(revision, original);
    expect(gateway.import).not.toHaveBeenCalled();
    await store.confirmImport();
    expect(gateway.import).toHaveBeenCalledWith(revision, expect.any(String), original, 'c'.repeat(64));
    expect(store.getSnapshot().imported).toEqual({ imported: 1, quarantined: 1 });
  });

  it('WS-T-03 reconciles a changed item once, then refreshes to its confirmed values', async () => {
    const changed: PlanningSnapshot = { ...empty, reconciliationKeys: new Set([key]) };
    const { gateway, store } = setup(vi.fn<PlanningGateway['read']>().mockResolvedValue(changed));
    await allow(store);
    expect(await store.save(key, { priority: 'low' })).toBe(false);
    expect(gateway.save).not.toHaveBeenCalled();
    gateway.read.mockResolvedValue(saved);
    expect(await store.reconcile(key)).toBe(true);
    expect(gateway.reconcile).toHaveBeenCalledWith(revision, expect.any(String), key);
    expect(store.getSnapshot().snapshot?.items.get(key)).toEqual(row);
    expect(await store.reconcile(key)).toBe(false);
    expect(gateway.reconcile).toHaveBeenCalledTimes(1);
  });

  it('WS-T-03 marks a record removed from the active source as archived and stays usable', async () => {
    const changed: PlanningSnapshot = { ...empty, reconciliationKeys: new Set([key]) };
    const { gateway, store } = setup(vi.fn<PlanningGateway['read']>().mockResolvedValue(changed));
    await allow(store);
    gateway.reconcile.mockRejectedValueOnce(new PlanningError('archived'));
    expect(await store.reconcile(key)).toBe(false);
    expect(store.getSnapshot()).toMatchObject({ phase: 'ready', issue: 'archived', archived: new Set([key]) });
  });
});
