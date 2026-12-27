// Task 791 (F-098, AC-F098-05, -08, -12; BR-019): the React-free dashboard controller with a fake platform and data.
import { describe, expect, test, vi } from 'vitest';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { DashboardLayout } from '@reps/shared/dashboard';
import {
  createDashboardController,
  type DashboardContext,
} from '../../../packages/domain-identity/src/data/dashboard-controller.ts';
import type { DashboardLayoutRecord } from '../../../packages/domain-identity/src/data/layout-types.ts';

const ACCOUNT = 'me' as AccountId;
const layout = (name: string) => ({ name }) as unknown as DashboardLayout;
const FALLBACK = layout('default');
const record = (name: string, revision: number) =>
  ({ layout: layout(name), revision }) as unknown as DashboardLayoutRecord;
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(
  over: {
    device?: DashboardLayoutRecord;
    server?: DashboardLayoutRecord | null;
    loadSync?: () => Promise<never>;
    connections?: () => Promise<null | never[]>;
  } = {},
) {
  let ids = 0;
  const stored = over.device ? { accountId: ACCOUNT, layouts: { client: over.device } } : null;
  const put = vi.fn(async () => undefined);
  const getDashboardLayout = vi.fn(async () => ({ ok: true as const, value: over.server ?? null }));
  const setDashboardLayout = vi.fn();
  const controller = createDashboardController(
    {
      layoutStore: { get: async () => ({ ok: true, value: stored as never }), put },
      newOperationId: () => `op-${++ids}` as OperationId,
      loadSync:
        over.loadSync ??
        (async () => ({
          readRecord: (r) => ({ layout: structuredClone(r.layout), message: null }),
          saveMessage: (e) => `msg:${e.kind}`,
        })),
    },
    { accountId: ACCOUNT, fallback: FALLBACK },
  );
  const context = {
    surface: 'client',
    accountId: ACCOUNT,
    identity: { getDashboardLayout, setDashboardLayout },
    registry: [],
    known: [],
    enabled: new Set<string>(),
    titleOf: (t: string) => t,
    fallback: FALLBACK,
    ...(over.connections ? { connections: over.connections } : {}),
  } as unknown as DashboardContext;
  const shown: DashboardLayout[] = [];
  const listener = vi.fn(() => shown.push(controller.getSnapshot().shown));
  controller.subscribe(listener);
  return { controller, context, listener, shown, put, getDashboardLayout, setDashboardLayout };
}

describe('dashboard controller: reading', () => {
  test('shows the device copy, then the server copy', async () => {
    const s = setup({ device: record('device', 1), server: record('server', 2) });
    s.controller.load(s.context);
    await settle();
    expect(s.shown).toEqual([layout('device'), layout('server')]);
  });

  test('a grown default is not shown before the device copy, and shows when there is none', async () => {
    const grown = layout('grown');
    const stored = setup({ device: record('device', 1) });
    stored.controller.load({ ...stored.context, fallback: grown });
    await settle();
    expect(stored.shown).toEqual([layout('device')]);
    const none = setup();
    none.controller.load({ ...none.context, fallback: grown });
    await settle();
    expect(none.controller.getSnapshot().shown).toBe(grown);
  });

  test('the snapshot is the same object between changes and an unchanged read does not notify', async () => {
    const s = setup({ server: record('server', 2) });
    s.controller.load(s.context);
    await settle();
    const before = s.controller.getSnapshot();
    expect(s.controller.getSnapshot()).toBe(before);
    s.listener.mockClear();
    s.controller.load(s.context);
    await settle();
    expect(s.listener).not.toHaveBeenCalled();
    expect(s.controller.getSnapshot()).toBe(before);
  });

  test('a stopped load is ignored', async () => {
    const s = setup({ server: record('server', 2) });
    s.controller.load(s.context)();
    await settle();
    expect(s.listener).not.toHaveBeenCalled();
    expect(s.getDashboardLayout).not.toHaveBeenCalled();
  });

  test('unreadable connections apply nothing', async () => {
    const s = setup({ device: record('device', 1), server: record('server', 2), connections: async () => null });
    s.controller.load(s.context);
    await settle();
    expect(s.controller.getSnapshot().shown).toBe(FALLBACK);
    expect(s.listener).not.toHaveBeenCalled();
  });

  test('a rejected loadSync keeps the default layout', async () => {
    const s = setup({ server: record('server', 2), loadSync: () => Promise.reject(new Error('chunk')) });
    s.controller.load(s.context);
    await settle();
    expect(s.controller.getSnapshot().shown).toBe(FALLBACK);
  });
});

describe('dashboard controller: saving', () => {
  const ids = (s: ReturnType<typeof setup>) => s.setDashboardLayout.mock.calls.map((c) => c[1].operationId);
  const fail = (kind: string) => ({ ok: false, error: { kind } });
  async function editing(kind: string) {
    const s = setup();
    s.setDashboardLayout.mockResolvedValue(fail(kind));
    s.controller.edit();
    s.controller.change(layout('draft'), null);
    await s.controller.done(s.context);
    return s;
  }

  test('the save stays "saving" while the answer is applied, so an edit made then is refused, not dropped', async () => {
    let release = (): void => undefined;
    let held = false;
    const s = setup({
      connections: async () => {
        if (held) await new Promise<void>((resolve) => (release = resolve));
        return [] as never;
      },
    });
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('draft', 2) });
    s.controller.edit();
    s.controller.change(layout('draft'), null);
    held = true;
    const done = s.controller.done(s.context);
    await settle();
    expect(s.controller.getSnapshot().saving).toBe(true);
    s.controller.change(layout('late'), null);
    expect(s.controller.getSnapshot().draft).toEqual(layout('draft'));
    release();
    await done;
    expect(s.controller.getSnapshot()).toMatchObject({ draft: null, saving: false });
  });

  test('a failure while applying the answer does not leave the controller saving', async () => {
    const s = setup({ loadSync: () => Promise.reject(new Error('chunk')) });
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('draft', 2) });
    s.controller.edit();
    s.controller.change(layout('draft'), null);
    await expect(s.controller.done(s.context)).rejects.toThrow('chunk');
    expect(s.controller.getSnapshot().saving).toBe(false);
  });

  test.each(['offline', 'unconfirmed'])('%s keeps the draft and the operation id for the retry', async (kind) => {
    const s = await editing(kind);
    expect(s.controller.getSnapshot()).toMatchObject({ draft: layout('draft'), saving: false, message: `msg:${kind}` });
    await s.controller.done(s.context);
    expect(ids(s)).toEqual(['op-1', 'op-1']);
  });

  test('a definitive answer clears the operation id', async () => {
    const s = await editing('invalid');
    await s.controller.done(s.context);
    expect(ids(s)).toEqual(['op-1', 'op-2']);
  });

  test.each(['change', 'reset', 'cancel'] as const)('%s clears the operation id', async (action) => {
    const s = await editing('unconfirmed');
    if (action === 'change') s.controller.change(layout('other'), 'w1');
    if (action === 'reset') s.controller.reset(FALLBACK);
    if (action === 'cancel') {
      s.controller.cancel();
      expect(s.controller.getSnapshot().draft).toBeNull();
      s.controller.edit();
    }
    await s.controller.done(s.context);
    expect(ids(s)).toEqual(['op-1', 'op-2']);
  });

  test('a stale revision applies the current record with the conflict message', async () => {
    const s = setup();
    s.setDashboardLayout.mockResolvedValue({
      ok: false,
      error: { kind: 'stale_revision', current: record('theirs', 5) },
    });
    s.controller.edit();
    s.controller.change(layout('mine'), null);
    await s.controller.done(s.context);
    expect(s.controller.getSnapshot()).toMatchObject({
      shown: layout('theirs'),
      draft: null,
      message: 'msg:stale_revision',
    });
    s.controller.edit();
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls[1]?.[0].baseRevision).toBe(5);
    expect(ids(s)).toEqual(['op-1', 'op-2']);
  });

  test('a save shows the built layout and its revision is the next base', async () => {
    const s = setup();
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('mine', 3) });
    s.controller.edit();
    await s.controller.done(s.context);
    s.controller.edit();
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls.map((c) => c[0].baseRevision)).toEqual([null, 3]);
    expect(s.controller.getSnapshot().draft).toBeNull();
  });
});

// AC-F098-08: what an open edit or a save in flight must not lose.
describe('dashboard controller: a newer read during an edit', () => {
  /** A server read that answers only when told to. */
  async function editingBeforeTheRead() {
    const s = setup({ device: record('device', 1) });
    let answer!: (value: DashboardLayoutRecord) => void;
    s.getDashboardLayout.mockImplementation(
      () => new Promise((resolve) => (answer = (value) => resolve({ ok: true, value }))),
    );
    s.controller.load(s.context);
    await settle();
    s.controller.edit();
    s.controller.change(layout('draft'), null);
    return { ...s, answer };
  }

  test('the save names the revision the draft was copied from, so it cannot overwrite the newer one', async () => {
    const s = await editingBeforeTheRead();
    s.setDashboardLayout.mockResolvedValue({
      ok: false,
      error: { kind: 'stale_revision', current: record('server', 2) },
    });
    s.answer(record('server', 2));
    await settle();
    expect(s.controller.getSnapshot()).toMatchObject({ shown: layout('device'), draft: layout('draft') });
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls[0]?.[0].baseRevision).toBe(1);
    expect(s.controller.getSnapshot()).toMatchObject({ shown: layout('server'), draft: null });
  });

  test('cancel shows the newer layout and its revision is the base of the next save', async () => {
    const s = await editingBeforeTheRead();
    s.answer(record('server', 2));
    await settle();
    s.controller.cancel();
    await settle();
    expect(s.controller.getSnapshot()).toMatchObject({ shown: layout('server'), draft: null });
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('server', 3) });
    s.controller.edit();
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls[0]?.[0].baseRevision).toBe(2);
  });

  test('a read older than what is known changes nothing', async () => {
    const s = setup({ device: record('device', 5), server: record('old', 4) });
    s.controller.load(s.context);
    await settle();
    expect(s.controller.getSnapshot().shown).toEqual(layout('device'));
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('device', 6) });
    s.controller.edit();
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls[0]?.[0].baseRevision).toBe(5);
  });

  test('a read older than what is known does not overwrite the device copy', async () => {
    const s = setup({ device: record('device', 5), server: record('old', 4) });
    s.controller.load(s.context);
    await settle();
    expect(s.put).not.toHaveBeenCalled();
  });
});

describe('dashboard controller: a save in flight', () => {
  test.each(['change', 'reset', 'cancel'] as const)('%s is ignored until the save answers', async (action) => {
    const s = setup();
    let answer!: (value: unknown) => void;
    s.setDashboardLayout.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    s.controller.edit();
    s.controller.change(layout('draft'), null);
    const saving = s.controller.done(s.context);
    if (action === 'change') s.controller.change(layout('late'), 'w1');
    if (action === 'reset') s.controller.reset(FALLBACK);
    if (action === 'cancel') s.controller.cancel();
    expect(s.controller.getSnapshot()).toMatchObject({ draft: layout('draft'), saving: true, focus: null });
    answer({ ok: false, error: { kind: 'unconfirmed' } });
    await saving;
    // The ignored action did not drop the operation id: the retry is the same save.
    s.setDashboardLayout.mockResolvedValue({ ok: true, value: record('draft', 1) });
    await s.controller.done(s.context);
    expect(s.setDashboardLayout.mock.calls.map((c) => c[1].operationId)).toEqual(['op-1', 'op-1']);
  });
});
